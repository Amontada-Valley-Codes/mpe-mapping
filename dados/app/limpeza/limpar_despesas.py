"""
Limpeza dos documentos de despesa da nova ingestão (SIM/TCE-CE): órgãos,
unidades orçamentárias, empenhos, pagamentos e estornos.

Cada função recebe a lista bruta e devolve (registros_limpos, descartes), com
exatamente as colunas das tabelas do banco. Descartes trazem o motivo: nada
some em silêncio. Valores monetários são Decimal (RN-01); vínculos só por chave
composta, nunca por posição (RN-07).

Chaves e IDs (LIM-03):
    empenho   = (município, exercício, órgão, unidade, data de emissão, número)
    pagamento = chave do empenho + (subempenho, nota de pagamento)
    id_*      = SHA-1 da chave normalizada
"""
import hashlib
import re
from collections import Counter
from datetime import date, datetime
from decimal import Decimal, InvalidOperation

from app.limpeza.limpar_empresas import padronizar_cnpj

CENTAVO = Decimal("0.01")


# ============================================================
# Normalização de campos
# ============================================================

def _texto(valor) -> str:
    return "" if valor is None else str(valor).strip()


def normalizar_data(valor) -> date | None:
    """Aceita date, datetime, '2025-01-31T00:00:00' e '20250131'. Inválida vira None."""
    if isinstance(valor, datetime):
        return valor.date()
    if isinstance(valor, date):
        return valor
    texto = _texto(valor)
    if not texto:
        return None
    try:
        return datetime.fromisoformat(texto).date()
    except ValueError:
        return None


def normalizar_valor(valor) -> Decimal:
    """
    Decimal com 2 casas. Levanta ValueError (com o motivo) para ausente, não
    numérico, não finito, negativo ou com fração de centavo. Nunca arredonda
    para fazer um total fechar.
    """
    if valor is None or isinstance(valor, bool):
        raise ValueError("valor ausente")
    try:
        decimal = Decimal(str(valor).strip())
        if not decimal.is_finite():
            raise ValueError("valor não finito")
        if decimal < 0:
            raise ValueError("valor negativo")
        centavos = decimal.quantize(CENTAVO)
    except InvalidOperation:
        raise ValueError("valor não numérico ou fora do intervalo") from None
    if decimal != centavos:
        raise ValueError("valor com fração de centavo")
    return centavos


def normalizar_exercicio(valor) -> int | None:
    """O SIM usa 202500 para o orçamento de 2025; o banco guarda o ano."""
    texto = _texto(valor)
    if not texto.isdigit():
        return None
    ano = int(texto)
    if ano > 9999:
        ano //= 100
    return ano if 2007 <= ano <= 2100 else None


def normalizar_referencia(valor) -> str | None:
    """Mês de referência no formato AAAAMM."""
    texto = _texto(valor)
    return texto if re.fullmatch(r"[0-9]{6}", texto) else None


# ============================================================
# Chaves compostas e IDs estáveis (LIM-03)
# ============================================================

def chave_empenho(registro: dict, *, estorno: bool = False) -> tuple[str, ...]:
    """Seis campos; ValueError se algum faltar. O estorno chama o número de numero_nota_empenho."""
    exercicio = normalizar_exercicio(registro.get("exercicio_orcamento"))
    data = normalizar_data(registro.get("data_emissao_empenho"))
    valores = (
        _texto(registro.get("codigo_municipio")),
        "" if exercicio is None else str(exercicio),
        _texto(registro.get("codigo_orgao")),
        _texto(registro.get("codigo_unidade_orcamentaria")),
        "" if data is None else data.isoformat(),
        _texto(registro.get("numero_nota_empenho" if estorno else "numero_empenho")),
    )
    if not all(valores):
        raise ValueError("chave do empenho incompleta")
    return valores


def chave_pagamento(registro: dict, *, estorno: bool = False) -> tuple[str, ...]:
    """Oito campos: chave do empenho + subempenho + nota de pagamento."""
    sub = _texto(registro.get("numero_sub_empenho_nota_pagamento" if estorno else "numero_sub_empenho"))
    nota = _texto(registro.get("numero_nota_pagamento"))
    if not sub or not nota:
        raise ValueError("chave do pagamento incompleta")
    return chave_empenho(registro, estorno=estorno) + (sub, nota)


def gerar_id(chave: tuple[str, ...]) -> str:
    """SHA-1 (40 hex) da chave: o mesmo documento sempre gera o mesmo ID."""
    return hashlib.sha1("|".join(chave).encode("utf-8")).hexdigest()


# ============================================================
# Cadastros: órgãos e unidades (LIM-07)
# ============================================================

def _unicos(registros: list[dict], chave) -> list[dict]:
    vistos = {}
    for registro in registros:
        vistos.setdefault(chave(registro), registro)
    return list(vistos.values())


def limpar_orgaos(orgaos: list[dict]) -> tuple[list[dict], list[dict]]:
    limpos, descartes = [], []
    for bruto in orgaos:
        exercicio = normalizar_exercicio(bruto.get("exercicio_orcamento"))
        municipio, codigo = _texto(bruto.get("codigo_municipio")), _texto(bruto.get("codigo_orgao"))
        if exercicio is None or not municipio or not codigo:
            descartes.append({"motivo": "orgao_sem_chave", "chave": f"{municipio}/{codigo}"})
            continue
        limpos.append({
            "codigo_municipio": municipio,
            "exercicio_orcamento": exercicio,
            "codigo_orgao": codigo,
            "nome_orgao": " ".join(_texto(bruto.get("nome_orgao")).split()) or None,
            "codigo_tipo_unidade": _texto(bruto.get("codigo_tipo_unidade")) or None,
        })
    return _unicos(limpos, lambda o: (o["codigo_municipio"], o["exercicio_orcamento"], o["codigo_orgao"])), descartes


def limpar_unidades(unidades: list[dict]) -> tuple[list[dict], list[dict]]:
    """A unidade só existe dentro do órgão: a chave leva município, exercício e órgão."""
    limpos, descartes = [], []
    for bruto in unidades:
        exercicio = normalizar_exercicio(bruto.get("exercicio_orcamento"))
        municipio = _texto(bruto.get("codigo_municipio"))
        orgao, unidade = _texto(bruto.get("codigo_orgao")), _texto(bruto.get("codigo_unidade_orcamentaria"))
        if exercicio is None or not (municipio and orgao and unidade):
            descartes.append({"motivo": "unidade_sem_chave", "chave": f"{municipio}/{orgao}/{unidade}"})
            continue
        limpos.append({
            "codigo_municipio": municipio,
            "exercicio_orcamento": exercicio,
            "codigo_orgao": orgao,
            "codigo_unidade_orcamentaria": unidade,
            "nome_unidade": " ".join(_texto(bruto.get("nome_unidade")).split()) or None,
        })
    chave = lambda u: (u["codigo_municipio"], u["exercicio_orcamento"], u["codigo_orgao"], u["codigo_unidade_orcamentaria"])  # noqa: E731
    return _unicos(limpos, chave), descartes


# ============================================================
# Empenhos (LIM-04)
# ============================================================

def _mesclar(existentes: dict, id_: str, registro: dict, campos_relevantes: tuple, conflitos: list, rotulo: str) -> bool:
    """
    Registra o documento. Mesma chave e mesmo conteúdo relevante conta uma vez
    (guarda a menor referência); conteúdo diferente é conflito. True se era repetido.
    """
    anterior = existentes.get(id_)
    if anterior is None:
        existentes[id_] = registro
        return False
    if all(anterior[c] == registro[c] for c in campos_relevantes):
        anterior["data_referencia_doc"] = min(anterior["data_referencia_doc"], registro["data_referencia_doc"])
    else:
        conflitos.append({"documento": rotulo, "id": id_, "campos": [c for c in campos_relevantes if anterior[c] != registro[c]]})
    return True


def limpar_empenhos(empenhos: list[dict]) -> tuple[list[dict], list[dict], list[dict], set]:
    """
    Normaliza códigos, datas, CNPJ e valor; extrai o elemento (natureza[4:6]).
    Elemento fora das 7 naturezas é mantido (a view o chama de "OUTRA") e
    contado no relatório. Retorna (limpos, descartes, conflitos, ids_descartados).
    """
    limpos, descartes, conflitos = {}, [], []
    ids_descartados = set()
    for bruto in empenhos:
        try:
            chave = chave_empenho(bruto)
        except ValueError as erro:
            descartes.append({"motivo": str(erro), "chave": _texto(bruto.get("numero_empenho"))})
            continue
        id_empenho = gerar_id(chave)
        natureza = _texto(bruto.get("codigo_elemento_despesa"))
        cnpj = padronizar_cnpj(bruto.get("numero_documento_negociante"))
        data_referencia = normalizar_referencia(bruto.get("data_referencia_doc"))
        try:
            valor = normalizar_valor(bruto.get("valor_empenhado"))
            motivo = None
        except ValueError as erro:
            valor, motivo = None, f"valor_empenhado: {erro}"
        if motivo is None and not re.fullmatch(r"[0-9]{8}", natureza):
            motivo = "natureza_invalida"
        if motivo is None and cnpj is None:
            motivo = "cnpj_invalido"
        if motivo is None and data_referencia is None:
            motivo = "referencia_invalida"
        if motivo:
            ids_descartados.add(id_empenho)
            descartes.append({"motivo": motivo, "chave": "/".join(chave)})
            continue
        registro = {
            "id_empenho": id_empenho,
            "codigo_municipio": chave[0],
            "exercicio_orcamento": int(chave[1]),
            "codigo_orgao": chave[2],
            "codigo_unidade_orcamentaria": chave[3],
            "data_emissao_empenho": date.fromisoformat(chave[4]),
            "numero_empenho": chave[5],
            "data_referencia_doc": data_referencia,
            "cnpj": cnpj,
            "nome_negociante": " ".join(_texto(bruto.get("nome_negociante")).split()) or None,
            "codigo_natureza": natureza,
            "elemento": natureza[4:6],
            "valor_empenhado": valor,
            "codigo_funcao": _texto(bruto.get("codigo_funcao")) or None,
            "codigo_subfuncao": _texto(bruto.get("codigo_subfuncao")) or None,
            "codigo_fonte": _texto(bruto.get("codigo_fonte")) or None,
        }
        _mesclar(limpos, id_empenho, registro, ("cnpj", "codigo_natureza", "valor_empenhado"),
                 conflitos, "empenho")
    return list(limpos.values()), descartes, conflitos, ids_descartados


# ============================================================
# Pagamentos (LIM-05)
# ============================================================

def limpar_pagamentos(
    pagamentos: list[dict], empenhos: list[dict], ids_empenhos_descartados: set
) -> tuple[list[dict], list[dict], list[dict], list[dict]]:
    """
    Vincula cada pagamento ao empenho pela chave de 6 campos. O valor é
    valor_nota_pagamento (nunca valor_empenhado_a_pagar) e o estado de estorno
    vem de estado_de_estornado (0 mantido, 1 estornado).
    Retorna (limpos, descartes, conflitos, orfaos): órfão é pagamento cujo
    empenho não existe na coleta; os de empenho já descartado só são descartados.
    """
    ids_empenhos = {e["id_empenho"] for e in empenhos}
    limpos, descartes, conflitos, orfaos = {}, [], [], []
    for bruto in pagamentos:
        try:
            chave = chave_pagamento(bruto)
        except ValueError as erro:
            descartes.append({"motivo": str(erro), "chave": _texto(bruto.get("numero_nota_pagamento"))})
            continue
        id_empenho = gerar_id(chave[:6])
        id_pagamento = gerar_id(chave)
        rotulo = "/".join(chave)
        data = normalizar_data(bruto.get("data_nota_pagamento"))
        referencia = normalizar_referencia(bruto.get("data_referencia_doc"))
        estado = _texto(bruto.get("estado_de_estornado"))
        try:
            valor = normalizar_valor(bruto.get("valor_nota_pagamento"))
            motivo = None
        except ValueError as erro:
            valor, motivo = None, f"valor_nota_pagamento: {erro}"
        if motivo is None and (data is None or referencia is None):
            motivo = "data_ou_referencia_invalida"
        if motivo is None and estado not in ("0", "1"):
            motivo = "estado_de_estornado_invalido"
        if motivo:
            descartes.append({"motivo": motivo, "chave": rotulo})
            continue
        if id_empenho not in ids_empenhos:
            if id_empenho in ids_empenhos_descartados:
                descartes.append({"motivo": "empenho_descartado", "chave": rotulo})
            else:
                orfaos.append({"motivo": "pagamento_sem_empenho", "chave": rotulo})
            continue
        registro = {
            "id_pagamento": id_pagamento,
            "id_empenho": id_empenho,
            "codigo_municipio": chave[0],
            "numero_sub_empenho": chave[6],
            "numero_nota_pagamento": chave[7],
            "data_referencia_doc": referencia,
            "data_nota_pagamento": data,
            "valor_pago": valor,
            "estornado": estado == "1",
        }
        _mesclar(limpos, id_pagamento, registro, ("data_nota_pagamento", "valor_pago", "estornado"),
                 conflitos, "pagamento")
    return list(limpos.values()), descartes, conflitos, orfaos


# ============================================================
# Estornos (LIM-06)
# ============================================================

def conciliar_estornos(estornos: list[dict], pagamentos: list[dict]) -> tuple[list[dict], list[dict], list[dict]]:
    """
    Relaciona os estornos aos pagamentos (chave de 8 campos, com os nomes
    alternativos do estorno) e confere estado_de_estornado x existência do
    estorno. O pagamento é estornado uma única vez, pela coluna `estornado`
    (a view exclui essas linhas; nada é subtraído de novo). Divergências vão
    para o relatório e nunca são resolvidas em silêncio.
    Retorna (estornos_limpos, descartes, divergencias).
    """
    por_id = {p["id_pagamento"]: p for p in pagamentos}
    limpos, descartes, divergencias = {}, [], []
    com_estorno = set()
    for bruto in estornos:
        try:
            chave = chave_pagamento(bruto, estorno=True)
        except ValueError as erro:
            descartes.append({"motivo": str(erro), "chave": _texto(bruto.get("numero_nota_pagamento"))})
            continue
        referencia = normalizar_referencia(bruto.get("data_referencia_doc"))
        if referencia is None:
            descartes.append({"motivo": "referencia_invalida", "chave": "/".join(chave)})
            continue
        id_pagamento = gerar_id(chave)
        data = normalizar_data(bruto.get("data_estorno_pagamento"))
        id_estorno = gerar_id(("estorno",) + chave + ("" if data is None else data.isoformat(),))
        justificativa = next((_texto(v) for k, v in bruto.items() if "justific" in k and _texto(v)), None)
        limpos.setdefault(id_estorno, {
            "id_estorno": id_estorno,
            "id_pagamento": id_pagamento,
            "codigo_municipio": chave[0],
            "data_referencia_doc": referencia,
            "data_estorno_pagamento": data,
            "justificativa": justificativa,
        })
        com_estorno.add(id_pagamento)
        pagamento = por_id.get(id_pagamento)
        if pagamento is None:
            divergencias.append({"tipo": "estorno_sem_pagamento", "chave": "/".join(chave)})
        elif not pagamento["estornado"]:
            divergencias.append({"tipo": "estorno_com_pagamento_nao_estornado", "chave": "/".join(chave)})
    for pagamento in pagamentos:
        if pagamento["estornado"] and pagamento["id_pagamento"] not in com_estorno:
            divergencias.append({"tipo": "estornado_sem_estorno", "chave": pagamento["id_pagamento"]})
    return list(limpos.values()), descartes, divergencias


# ============================================================
# Relacionamentos (LIM-09)
# ============================================================

def validar_relacionamentos(
    empresas: list[dict], orgaos: list[dict], unidades: list[dict], empenhos: list[dict]
) -> dict[str, list[dict]]:
    """
    Confere pagamento -> empenho -> empresa (CNPJ) -> órgão/unidade antes da
    gravação, para que as chaves estrangeiras do banco nunca falhem. Os
    pagamentos sem empenho já saem de limpar_pagamentos.
    """
    cnpjs = {e["cnpj"] for e in empresas}
    orgaos_ok = {(o["codigo_municipio"], o["exercicio_orcamento"], o["codigo_orgao"]) for o in orgaos}
    unidades_ok = {
        (u["codigo_municipio"], u["exercicio_orcamento"], u["codigo_orgao"], u["codigo_unidade_orcamentaria"])
        for u in unidades
    }
    sem_empresa = [{"id": e["id_empenho"], "cnpj": e["cnpj"]} for e in empenhos if e["cnpj"] not in cnpjs]
    chaves_unidade = lambda e: (e["codigo_municipio"], e["exercicio_orcamento"], e["codigo_orgao"], e["codigo_unidade_orcamentaria"])  # noqa: E731
    sem_unidade = [
        {"id": e["id_empenho"], "unidade": "/".join(map(str, chaves_unidade(e)))}
        for e in empenhos if chaves_unidade(e) not in unidades_ok
    ]
    unidades_sem_orgao = [
        {"unidade": "/".join(map(str, chaves_unidade(u)))}
        for u in unidades if chaves_unidade(u)[:3] not in orgaos_ok
    ]
    return {
        "empenhos_sem_empresa": sem_empresa,
        "empenhos_sem_unidade": sem_unidade,
        "unidades_sem_orgao": unidades_sem_orgao,
    }


def contar_motivos(descartes: list[dict]) -> dict[str, int]:
    """'valor_empenhado: valor negativo' e afins contam por motivo."""
    return dict(Counter(d["motivo"] for d in descartes))
