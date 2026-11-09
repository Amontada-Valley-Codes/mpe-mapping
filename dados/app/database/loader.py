import json
import logging
from datetime import datetime, timezone
from decimal import Decimal

from sqlalchemy import delete, select, tuple_

from app.database.db import SessionLocal
from app.database.upsert import upsert_bulk
from app.models.model import (
    ControleIngestao,
    Empenho,
    Empresa,
    Estorno,
    LicitacaoPNCP,
    Orgao,
    Pagamento,
    PendenciaCadastral,
    RelatorioLimpeza,
    UnidadeOrcamentaria,
)


logger = logging.getLogger(__name__)
TAMANHO_LOTE = 1000


def salvar_em_lotes(db, model, dados: list[dict], chave: str | list[str], tamanho_lote: int = TAMANHO_LOTE):
    if tamanho_lote < 1:
        raise ValueError("O tamanho do lote deve ser maior que zero.")

    total = len(dados)
    for inicio in range(0, total, tamanho_lote):
        lote = dados[inicio:inicio + tamanho_lote]
        upsert_bulk(db, model, lote, chave)

    if total:
        logger.info("Lotes processados | %s: %d", model.__name__, total)


# ============================================================
# Nova ingestão: despesas já limpas
# ============================================================

# Ordem de gravação = ordem das chaves estrangeiras (pais antes dos filhos).
TABELAS_DESPESAS = (
    ("empresas", Empresa),
    ("orgaos", Orgao),
    ("unidades_orcamentarias", UnidadeOrcamentaria),
    ("empenhos", Empenho),
    ("pagamentos", Pagamento),
    ("estornos", Estorno),
    ("pendencias_cadastrais", PendenciaCadastral),
)

CAMPOS_RELATORIO = (
    "valor_empenhado",
    "valor_pago_bruto",
    "valor_estornado",
    "valor_pago_liquido",
    "quantidade_pagamentos_orfaos",
    "quantidade_divergencias_estorno",
    "quantidade_pendencias_cadastrais",
)


def _chave_primaria(model) -> list[str]:
    return [coluna.name for coluna in model.__table__.primary_key.columns]


def _validar_linhas(nome: str, model, linhas: list[dict]) -> list[dict]:
    """
    Confere o contrato com a limpeza: só colunas da tabela, obrigatórias
    presentes e chave primária sem repetição conflitante. Repetição idêntica
    é gravada uma vez; conflitante interrompe, pois a limpeza deveria ter resolvido.
    """
    colunas = {coluna.name for coluna in model.__table__.columns}
    obrigatorias = {
        coluna.name for coluna in model.__table__.columns
        if not coluna.nullable and coluna.default is None and coluna.server_default is None
    }
    chave = _chave_primaria(model)
    unicas = {}
    for indice, linha in enumerate(linhas):
        extras = set(linha) - colunas
        if extras:
            raise ValueError(f"{nome}[{indice}]: colunas que a tabela não tem: {sorted(extras)}")
        faltando = {c for c in obrigatorias if linha.get(c) is None}
        if faltando:
            raise ValueError(f"{nome}[{indice}]: colunas obrigatórias vazias: {sorted(faltando)}")
        identificador = tuple(linha[c] for c in chave)
        anterior = unicas.get(identificador)
        if anterior is not None and anterior != linha:
            raise ValueError(f"{nome}: chave {identificador} repetida com conteúdo diferente")
        unicas[identificador] = linha
    # O INSERT em massa exige as mesmas colunas em todas as linhas: coluna opcional
    # que veio em alguma linha e faltou em outra é gravada como NULL nesta.
    enviadas = set().union(*unicas.values()) if unicas else set()
    return [{coluna: linha.get(coluna) for coluna in enviadas} for linha in unicas.values()]


def _referencias_do_lote(dados: dict, controle: dict | None) -> set[tuple[str, str]]:
    """Pares (município, AAAAMM) cujos pagamentos e estornos serão substituídos."""
    pares = {
        (linha["codigo_municipio"], linha["data_referencia_doc"])
        for nome in ("pagamentos", "estornos")
        for linha in dados.get(nome, [])
    }
    if controle is not None:
        pares.add((controle["codigo_municipio"], f"{controle['ano']:04d}{controle['mes']:02d}"))
    return pares


def _json_seguro(valor):
    # Decimal, date e datetime viram texto; o JSONB não aceita esses tipos direto.
    return json.loads(json.dumps(valor, default=str, ensure_ascii=False))


def _linha_relatorio(relatorio: dict, *, codigo_municipio: str, ano: int, mes: int, aprovado: bool) -> dict:
    return {
        "codigo_municipio": codigo_municipio,
        "ano": ano,
        "mes": mes,
        "aprovado": aprovado,
        "criado_em": datetime.now(timezone.utc),
        **{campo: relatorio.get(campo) for campo in CAMPOS_RELATORIO},
        "relatorio": _json_seguro(relatorio),
    }


def registrar_relatorio_limpeza(
    relatorio: dict, *, codigo_municipio: str, ano: int, mes: int, aprovado: bool
) -> None:
    """Grava só o relatório. Use para meses reprovados, que não gravam dados."""
    with SessionLocal.begin() as db:
        db.add(RelatorioLimpeza(**_linha_relatorio(
            relatorio, codigo_municipio=codigo_municipio, ano=ano, mes=mes, aprovado=aprovado,
        )))


def _finalizar_controle_despesas(db, controle: dict, dados: dict) -> None:
    stmt = select(ControleIngestao).where(
        ControleIngestao.codigo_municipio == controle["codigo_municipio"],
        ControleIngestao.ano == controle["ano"],
        ControleIngestao.mes == controle["mes"],
    ).with_for_update()
    registro = db.execute(stmt).scalar_one_or_none()
    if registro is None or registro.status != "em_andamento":
        raise RuntimeError("Controle de ingestão não iniciado ou em status inesperado.")
    if controle["status"] not in {"concluido", "sem_dados", "parcial"}:
        raise ValueError("Status de finalização inválido.")

    pagamentos = dados.get("pagamentos", [])
    registro.status = controle["status"]
    registro.quantidade_empresas = len(dados.get("empresas", []))
    registro.quantidade_empenhos = len(dados.get("empenhos", []))
    registro.quantidade_pagamentos = len(pagamentos)
    registro.quantidade_estornos = len(dados.get("estornos", []))
    registro.valor_pago_liquido = sum(
        (Decimal(str(p["valor_pago"])) for p in pagamentos if not p.get("estornado")), Decimal("0")
    )
    registro.finalizado_em = datetime.now(timezone.utc)
    registro.erro = None


def salvar_despesas_no_banco(
    dados: dict,
    *,
    controle: dict | None = None,
    relatorio: dict | None = None,
    atualizar_views: bool = False,
) -> dict[str, int]:
    """
    Grava os dados já limpos da nova ingestão em uma única transação.

    dados: {"empresas", "orgaos", "unidades_orcamentarias", "empenhos",
            "pagamentos", "estornos", "pendencias_cadastrais"} -> list[dict],
           cada dict com exatamente as colunas da tabela (chave ausente = lista vazia).
    controle: {"codigo_municipio", "ano", "mes", "status"}; o mês precisa ter passado por iniciar_controle.
    relatorio: relatório de validação da limpeza; gravado como aprovado.

    Os pagamentos e estornos das referências do lote (e do mês do controle) são
    substituídos: o que sumiu na coleta nova sai do banco. Empenhos, empresas e
    cadastros só são inseridos ou atualizados, porque outros meses os usam.
    Qualquer erro desfaz tudo.
    """
    desconhecidas = set(dados) - {nome for nome, _ in TABELAS_DESPESAS}
    if desconhecidas:
        raise ValueError(f"Coleções desconhecidas: {sorted(desconhecidas)}")
    linhas = {
        nome: _validar_linhas(nome, model, dados.get(nome) or [])
        for nome, model in TABELAS_DESPESAS
    }

    db = SessionLocal()
    try:
        pares = _referencias_do_lote(linhas, controle)
        if pares:
            for model in (Estorno, Pagamento):
                db.execute(delete(model).where(
                    tuple_(model.codigo_municipio, model.data_referencia_doc).in_(list(pares))
                ))

        for nome, model in TABELAS_DESPESAS:
            salvar_em_lotes(db, model, linhas[nome], _chave_primaria(model))

        resolvidas = [e["cnpj"] for e in linhas["empresas"] if e.get("status_consulta") == "sucesso"]
        if resolvidas:
            db.execute(delete(PendenciaCadastral).where(PendenciaCadastral.cnpj.in_(resolvidas)))

        if relatorio is not None:
            if controle is None:
                raise ValueError("relatorio exige controle (município, ano e mês).")
            db.add(RelatorioLimpeza(**_linha_relatorio(
                relatorio, codigo_municipio=controle["codigo_municipio"],
                ano=controle["ano"], mes=controle["mes"], aprovado=True,
            )))

        if controle is not None:
            _finalizar_controle_despesas(db, controle, linhas)

        db.commit()
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()

    if atualizar_views:
        from app.database.views import atualizar_agregados

        atualizar_agregados()

    return {nome: len(registros) for nome, registros in linhas.items()}


# ============================================================
# PNCP: licitações já limpas (limpeza/limpar_pncp.py)
# ============================================================

# Campos que importam para saber se uma licitação já gravada mudou de verdade
# (valor homologado, situação): o resto (texto descritivo) não é monitorado.
CAMPOS_MONITORADOS_PNCP = ("valor_estimado", "valor_homologado", "situacao_id", "situacao_nome")
AMOSTRA_ATUALIZACOES_PNCP = 5


def _diferencas_monitoradas(anterior: dict, nova: dict, campos: tuple[str, ...]) -> dict:
    return {
        campo: {"antes": anterior.get(campo), "depois": nova.get(campo)}
        for campo in campos
        if anterior.get(campo) != nova.get(campo)
    }


def salvar_licitacoes_pncp(licitacoes: list[dict]) -> dict:
    """
    Grava (upsert) as licitações do PNCP; rodar de novo só atualiza.

    Antes de gravar, compara com o que já estava no banco: é aqui que a ingestão
    automática do PNCP percebe quando o próprio PNCP atualizou valor homologado
    ou situação de uma licitação já carregada em um ciclo anterior.

    Retorna {"gravadas": total, "atualizadas": quantas já existiam com algum
    campo monitorado diferente, "amostra_atualizacoes": exemplos do que mudou}.
    """
    agora = datetime.now(timezone.utc)
    numeros = [licitacao["numero_controle_pncp"] for licitacao in licitacoes]
    linhas = [{**licitacao, "carregado_em": agora} for licitacao in licitacoes]

    db = SessionLocal()
    try:
        colunas = ("numero_controle_pncp", *CAMPOS_MONITORADOS_PNCP)
        existentes = {}
        if numeros:
            registros = db.execute(
                select(*(getattr(LicitacaoPNCP, coluna) for coluna in colunas))
                .where(LicitacaoPNCP.numero_controle_pncp.in_(numeros))
            )
            existentes = {linha[0]: dict(zip(colunas[1:], linha[1:])) for linha in registros}

        atualizacoes = []
        for licitacao in licitacoes:
            anterior = existentes.get(licitacao["numero_controle_pncp"])
            if anterior is None:
                continue
            diferencas = _diferencas_monitoradas(anterior, licitacao, CAMPOS_MONITORADOS_PNCP)
            if diferencas:
                atualizacoes.append({
                    "numero_controle_pncp": licitacao["numero_controle_pncp"],
                    "diferencas": diferencas,
                })

        salvar_em_lotes(db, LicitacaoPNCP, linhas, "numero_controle_pncp")
        db.commit()
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()

    if atualizacoes:
        logger.info("PNCP: %d licitação(ões) já carregada(s) tiveram valor/situação atualizados.",
                    len(atualizacoes))

    return {
        "gravadas": len(linhas),
        "atualizadas": len(atualizacoes),
        "amostra_atualizacoes": atualizacoes[:AMOSTRA_ATUALIZACOES_PNCP],
    }
