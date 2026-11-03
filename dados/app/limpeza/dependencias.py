"""
Orquestrador da limpeza (nova ingestão): retorno de buscar_dados -> banco.

Fluxo único (RN-09): ingestão -> limpeza -> banco. A limpeza não devolve
dados para a análise; o único destino é o banco, e só se o mês passar na
validação (RN-10).

    limpar(dados_brutos)             puro, sem banco: (dados_limpos, relatorio)
    executar_pipeline(dados_brutos)  limpa, valida e grava (ou grava só o relatório)

Rodar com dados reais de um mês (precisa do banco migrado):
    cd dados && .venv/bin/python -m app.limpeza.dependencias 004 2025 1
"""
import logging

from app.limpeza.limpar_despesas import (
    conciliar_estornos,
    limpar_empenhos,
    limpar_orgaos,
    limpar_pagamentos,
    limpar_unidades,
    validar_relacionamentos,
)
from app.limpeza.limpar_empresas import limpar_empresas
from app.limpeza.validar_final import gerar_relatorio, imprimir_relatorio

logger = logging.getLogger(__name__)

# As 7 chaves que buscar_dados entrega (LIM-01).
COLECOES_ENTRADA = (
    "empenhos", "pagamentos", "estornos", "orgaos", "unidades_orcamentarias", "empresas", "pendencias",
)


def validar_entrada(dados_brutos: dict) -> None:
    """Chave ausente ou de tipo errado gera erro claro, em vez de KeyError no meio da limpeza."""
    if not isinstance(dados_brutos, dict):
        raise ValueError("O retorno da ingestão deve ser um dict com as 7 coleções.")
    faltando = [c for c in COLECOES_ENTRADA if c not in dados_brutos]
    if faltando:
        raise ValueError(f"O retorno da ingestão não trouxe: {faltando}")
    invalidas = [c for c in COLECOES_ENTRADA if not isinstance(dados_brutos[c], list)]
    if invalidas:
        raise ValueError(f"Coleções que deveriam ser listas: {invalidas}")


def limpar(dados_brutos: dict, parametros: dict | None = None) -> tuple[dict, dict]:
    """
    Limpa o retorno da ingestão. Devolve (dados_limpos, relatorio), com os
    dados no formato de salvar_despesas_no_banco (uma lista de dicts por tabela).
    """
    validar_entrada(dados_brutos)
    logger.info("Limpeza | recebido: %s", {c: len(dados_brutos[c]) for c in COLECOES_ENTRADA})

    empresas, pendencias = limpar_empresas(dados_brutos["empresas"])
    orgaos, descartes_orgaos = limpar_orgaos(dados_brutos["orgaos"])
    unidades, descartes_unidades = limpar_unidades(dados_brutos["unidades_orcamentarias"])
    empenhos, descartes_empenhos, conflitos_empenhos, descartados = limpar_empenhos(dados_brutos["empenhos"])
    pagamentos, descartes_pagamentos, conflitos_pagamentos, orfaos = limpar_pagamentos(
        dados_brutos["pagamentos"], empenhos, descartados
    )
    estornos, descartes_estornos, divergencias = conciliar_estornos(dados_brutos["estornos"], pagamentos)

    limpos = {
        "empresas": empresas,
        "orgaos": orgaos,
        "unidades_orcamentarias": unidades,
        "empenhos": empenhos,
        "pagamentos": pagamentos,
        "estornos": estornos,
        "pendencias_cadastrais": pendencias,
    }
    relatorio = gerar_relatorio(
        brutos=dados_brutos,
        limpos=limpos,
        descartes={
            "orgaos": descartes_orgaos, "unidades": descartes_unidades, "empenhos": descartes_empenhos,
            "pagamentos": descartes_pagamentos, "estornos": descartes_estornos,
        },
        conflitos=conflitos_empenhos + conflitos_pagamentos,
        orfaos=orfaos,
        divergencias_estorno=divergencias,
        relacionamentos=validar_relacionamentos(empresas, orgaos, unidades, empenhos),
        parametros=parametros,
    )
    return limpos, relatorio


def executar_pipeline(dados_brutos: dict, *, controle: dict | None = None, imprimir: bool = False) -> dict:
    """
    Limpa, valida e grava o mês no banco. `controle` ({"codigo_municipio",
    "ano", "mes", "status"}) exige iniciar_controle antes, como no fluxo da
    ingestão. Retorna só o relatório e as contagens gravadas:

        {"status": ..., "relatorio": {...}, "gravado": {tabela: n} | None}

    Mês reprovado não grava nada nas tabelas de dados; só o relatório
    (aprovado=False) e `gravado` volta None.
    """
    from app.database.loader import registrar_relatorio_limpeza, salvar_despesas_no_banco

    parametros = None
    if controle is not None:
        parametros = {k: controle[k] for k in ("codigo_municipio", "ano", "mes")}

    limpos, relatorio = limpar(dados_brutos, parametros)
    if imprimir:
        imprimir_relatorio(relatorio)

    if controle is not None and controle["status"] == "concluido" and not (limpos["empenhos"] or limpos["pagamentos"]):
        controle = {**controle, "status": "sem_dados"}
    status = controle["status"] if controle else None

    if not relatorio["pronto_para_persistencia"]:
        logger.warning("Mês reprovado na validação: %s", relatorio["bloqueios"])
        if controle is not None:
            registrar_relatorio_limpeza(relatorio, **parametros, aprovado=False)
        return {"status": status, "relatorio": relatorio, "gravado": None}

    gravado = salvar_despesas_no_banco(limpos, controle=controle, relatorio=relatorio if controle else None)
    return {"status": status, "relatorio": relatorio, "gravado": gravado}


if __name__ == "__main__":
    import sys
    from datetime import date
    from calendar import monthrange

    from app.database.referencias import NATUREZAS
    from app.ingestion.ingestao import buscar_dados
    from app.utils.controle_ingestao import iniciar_controle

    municipio, ano, mes = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
    inicio, fim = date(ano, mes, 1), date(ano, mes, monthrange(ano, mes)[1])
    iniciar_controle(municipio, ano, mes, inicio, fim, forcar_reprocessamento=True)
    brutos = buscar_dados(municipio, inicio.strftime("%Y%m%d"), fim.strftime("%Y%m%d"),
                          ano_orcamento=ano, elementos_despesa=list(NATUREZAS))
    resultado = executar_pipeline(
        brutos, controle={"codigo_municipio": municipio, "ano": ano, "mes": mes, "status": "concluido"},
        imprimir=True,
    )
    print("gravado:", resultado["gravado"])
