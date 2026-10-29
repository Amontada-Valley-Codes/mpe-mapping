"""
ANÁLISES ESTATÍSTICAS DE COMPRAS DE ME E EPP

Fonte: app.database.consultas
View principal: vw_fato_despesa (uma linha por pagamento líquido)

As análises de pagamentos usam valor_pago.
O valor_empenhado não é somado por linha de pagamento, pois o mesmo
empenho pode aparecer em vários pagamentos. Onde ele é usado
(execução, faixas de valor), conta-se uma vez por id_empenho.

Convenções:
- Percentuais cujo denominador é zero retornam NaN (e não 0%), exceto
  nas participações simples, que retornam 0.0 (ver `percentual`).
- Os nomes de colunas anteriores foram mantidos; colunas novas foram
  apenas acrescentadas.
"""

from __future__ import annotations

import warnings
from typing import Any, Callable

import pandas as pd

from app.database.consultas import FiltroDespesa, get_fato_despesa


# ============================================================
# CONSTANTES
# ============================================================

NATUREZAS_PROJETO = {
    "30": "Material de consumo",
    "32": "Material, bem ou serviço para distribuição gratuita",
    "35": "Serviços de consultoria",
    "39": "Outros serviços de terceiros - pessoa jurídica",
    "40": "Serviços de tecnologia da informação e comunicação",
    "51": "Obras e instalações",
    "52": "Equipamentos e material permanente",
}

DESCRICOES_EXTRAS = {
    "OUTRA": "Outras naturezas",
    "NÃO INFORMADO": "Não informado",
}

PORTES = ["ME", "EPP", "DEMAIS", "NÃO INFORMADO"]
PORTES_MPE = {"ME", "EPP"}

# Faixas de valor por empenho (limite superior inclusivo).
# Referência: LC 123/2006, art. 48, I (R$ 80 mil). É um proxy, pois a
# regra legal vale para licitações e não para empenhos.
LIMITE_LC123 = 80_000.0
FAIXAS_VALOR = [
    (10_000.0, "Até R$ 10 mil"),
    (50_000.0, "R$ 10 mil a R$ 50 mil"),
    (80_000.0, "R$ 50 mil a R$ 80 mil"),
    (500_000.0, "R$ 80 mil a R$ 500 mil"),
    (float("inf"), "Acima de R$ 500 mil"),
]

# Colunas do dicionário da vw_fato_despesa (seção 3.2 do backlog).
COLUNAS_VIEW = [
    "id_pagamento", "id_empenho", "codigo_municipio",
    "exercicio_orcamento", "data_pagamento", "ano_pagamento",
    "mes_pagamento", "data_emissao_empenho", "prazo_pagamento_dias",
    "restos_a_pagar", "codigo_orgao", "nome_orgao", "codigo_unidade",
    "nome_unidade", "codigo_natureza", "elemento", "categoria_despesa",
    "valor_pago", "valor_empenhado", "cnpj", "razao_social", "porte",
    "classificacao_mpe", "municipio_empresa", "uf_empresa",
    "ibge_empresa", "origem", "cnae_divisao", "data_inicio_atividade",
]

# Tipos das colunas devolvidas quando não há registros.
_TIPOS_VAZIO = {
    "codigo_municipio": "object",
    "data_pagamento": "datetime64[ns]",
    "valor_pago": "float64",
    "porte": "object",
    "cnpj": "object",
    "razao_social": "object",
    "municipio_empresa": "object",
    "uf_empresa": "object",
    "origem": "object",
    "id_empenho": "object",
    "elemento_normalizado": "object",
    "categoria_elemento": "object",
    "ano_pagamento": "Int64",
    "mes_pagamento": "Int64",
}

# Nome amigável do agrupamento -> coluna do DataFrame preparado.
_AGRUPAMENTOS = {
    "porte": "porte",
    "natureza": "categoria_elemento",
    "orgao": "nome_orgao",
}


class AnaliseDesconhecidaError(KeyError):
    """Nome de análise que não existe no registro ANALISES."""


class SemDadosError(ValueError):
    """Filtros que não retornaram nenhum registro (a rota deve responder 404)."""


# ============================================================
# FUNÇÕES AUXILIARES
# ============================================================

def percentual(parte: float, total: float) -> float:
    """Percentual de `parte` sobre `total`; retorna 0.0 se o total for zero."""
    if not total:
        return 0.0
    return float(parte) / float(total) * 100


def percentual_ou_nan(parte: float, total: float) -> float:
    """Percentual de `parte` sobre `total`; retorna NaN se o total for zero ou nulo."""
    if total is None or pd.isna(total) or not total:
        return float("nan")
    return float(parte) / float(total) * 100


def variacao_percentual(atual: float, anterior: float) -> float:
    """Variação percentual entre dois valores; NaN se o anterior for zero/ausente."""
    if anterior is None or pd.isna(anterior) or not anterior:
        return float("nan")
    return (float(atual) - float(anterior)) / float(anterior) * 100


def normalizar_chave(valor: Any) -> str | None:
    if valor is None or pd.isna(valor):
        return None

    texto = str(valor).strip()

    if not texto or texto.lower() in {"nan", "none", "null"}:
        return None

    return texto


def converter_valor(valor: Any) -> float:
    if valor is None or pd.isna(valor):
        return 0.0

    try:
        return float(valor)
    except (TypeError, ValueError):
        return 0.0


def normalizar_classificacao(valor: Any) -> str:
    if valor is None or pd.isna(valor):
        return "NÃO INFORMADO"

    texto = " ".join(str(valor).strip().upper().split())

    if texto in {"ME", "MICROEMPRESA", "MICRO EMPRESA"}:
        return "ME"

    if texto in {
        "EPP",
        "EMPRESA DE PEQUENO PORTE",
        "EMPRESAS DE PEQUENO PORTE",
    }:
        return "EPP"

    if texto in {"", "NAN", "NONE", "NULL", "NÃO INFORMADO"}:
        return "NÃO INFORMADO"

    return "DEMAIS"


def normalizar_codigo_elemento(valor: Any) -> str:
    """
    Extrai o elemento de despesa (2 dígitos).

    - Valor de 1 ou 2 dígitos: já é o elemento (completa com zero à esquerda).
    - Natureza completa (6 dígitos ou mais): RN-03, elemento = codigo[4:6].
    - Qualquer outro tamanho: NÃO INFORMADO.
    """
    if valor is None or pd.isna(valor):
        return "NÃO INFORMADO"

    texto = str(valor).strip()

    if texto.endswith(".0"):
        texto = texto[:-2]

    digitos = "".join(c for c in texto if c.isdigit())

    if not digitos:
        return "NÃO INFORMADO"

    if len(digitos) <= 2:
        return digitos.zfill(2)

    if len(digitos) >= 6:
        return digitos[4:6]

    return "NÃO INFORMADO"


def categoria_elemento(elemento: str) -> str:
    """Elemento dentro das 7 naturezas do projeto, senão 'OUTRA' (ou NÃO INFORMADO)."""
    if elemento in NATUREZAS_PROJETO or elemento == "NÃO INFORMADO":
        return elemento
    return "OUTRA"


def descricao_elemento(elemento: str) -> str:
    return NATUREZAS_PROJETO.get(
        elemento, DESCRICOES_EXTRAS.get(elemento, "Outras naturezas")
    )


def _dataframe_vazio() -> pd.DataFrame:
    """DataFrame vazio, já com as colunas que as análises esperam."""
    return pd.DataFrame(
        {coluna: pd.Series(dtype=tipo) for coluna, tipo in _TIPOS_VAZIO.items()}
    )


def _como_bool(serie: pd.Series) -> pd.Series:
    return (
        serie.fillna(False)
        .astype(str)
        .str.strip()
        .str.lower()
        .isin({"true", "1", "sim", "s", "yes"})
    )


# ============================================================
# PREPARAÇÃO DOS DADOS
# ============================================================

def preparar_dados(
    dados: pd.DataFrame | None = None,
) -> pd.DataFrame:
    """
    Prepara os dados retornados pela consulta atual.
    Não consulta nem combina as tabelas legadas.

    Quando não há registros, devolve um DataFrame vazio, mas já com as
    colunas esperadas (porte, valor_pago etc.), para que as análises
    posteriores não quebrem com KeyError.
    """
    if dados is None:
        dados = get_fato_despesa(FiltroDespesa())

    if dados is None:
        return _dataframe_vazio()

    dados = dados.copy()

    if dados.empty:
        vazio = _dataframe_vazio()
        for coluna in dados.columns:
            if coluna not in vazio.columns:
                vazio[coluna] = pd.Series(dtype="object")
        return vazio

    obrigatorias = {
        "codigo_municipio",
        "data_pagamento",
        "valor_pago",
    }
    ausentes = obrigatorias - set(dados.columns)

    if ausentes:
        raise ValueError(
            "Colunas ausentes em vw_fato_despesa: "
            + ", ".join(sorted(ausentes))
        )

    faltando_dicionario = [c for c in COLUNAS_VIEW if c not in dados.columns]
    if faltando_dicionario:
        warnings.warn(
            "vw_fato_despesa sem colunas do dicionário (algumas análises "
            "ficarão vazias): " + ", ".join(faltando_dicionario),
            stacklevel=2,
        )

    # O porte vem da própria view. A coluna classificacao_mpe (MPE/OUTROS)
    # NÃO serve de fallback: ela não distingue ME de EPP.
    if "porte" not in dados.columns:
        dados["porte"] = "NÃO INFORMADO"

    dados["porte"] = dados["porte"].apply(normalizar_classificacao)
    dados["valor_pago"] = dados["valor_pago"].apply(converter_valor)
    dados["data_pagamento"] = pd.to_datetime(
        dados["data_pagamento"], errors="coerce"
    )

    dados["codigo_municipio"] = (
        dados["codigo_municipio"].apply(normalizar_chave)
    )

    for coluna in (
        "cnpj",
        "razao_social",
        "municipio_empresa",
        "uf_empresa",
        "origem",
        "id_empenho",
    ):
        if coluna not in dados.columns:
            dados[coluna] = None

    dados["origem"] = (
        dados["origem"]
        .apply(lambda v: normalizar_chave(v))
        .fillna("NÃO INFORMADO")
        .str.upper()
    )

    if "valor_empenhado" in dados.columns:
        dados["valor_empenhado"] = dados["valor_empenhado"].apply(
            converter_valor
        )

    if "elemento" in dados.columns:
        origem_elemento = dados["elemento"]
    elif "codigo_natureza" in dados.columns:
        origem_elemento = dados["codigo_natureza"]
    else:
        origem_elemento = pd.Series(
            "NÃO INFORMADO", index=dados.index
        )

    dados["elemento_normalizado"] = (
        origem_elemento.apply(normalizar_codigo_elemento)
    )
    dados["categoria_elemento"] = (
        dados["elemento_normalizado"].apply(categoria_elemento)
    )

    if "ano_pagamento" not in dados.columns:
        dados["ano_pagamento"] = dados["data_pagamento"].dt.year

    if "mes_pagamento" not in dados.columns:
        dados["mes_pagamento"] = dados["data_pagamento"].dt.month

    return dados


# ============================================================
# FILTROS
# ============================================================

def aplicar_filtros(
    dados: pd.DataFrame,
    municipio: str | None = None,
    data_inicio: str | None = None,
    data_fim: str | None = None,
    exercicio: int | None = None,
) -> pd.DataFrame:
    resultado = dados.copy()

    if resultado.empty:
        return resultado

    if municipio:
        codigo = str(municipio).strip().zfill(3)
        resultado = resultado[
            resultado["codigo_municipio"] == codigo
        ]

    if data_inicio:
        inicio = pd.to_datetime(data_inicio, errors="raise")
        resultado = resultado[
            resultado["data_pagamento"] >= inicio
        ]

    if data_fim:
        fim = pd.to_datetime(data_fim, errors="raise")

        if fim == fim.normalize():
            resultado = resultado[
                resultado["data_pagamento"]
                < fim + pd.Timedelta(days=1)
            ]
        else:
            resultado = resultado[
                resultado["data_pagamento"] <= fim
            ]

    if exercicio is not None:
        resultado = resultado[
            resultado["data_pagamento"].dt.year == int(exercicio)
        ]

    return resultado.copy()


# ============================================================
# ANA-02: DESPESA POR PORTE
# ============================================================

def analisar_por_porte(dados: pd.DataFrame) -> pd.DataFrame:
    """Valor pago, pagamentos, empenhos, fornecedores e percentuais por porte."""
    colunas = [
        "porte",
        "valor_pago",
        "quantidade_pagamentos",
        "quantidade_empenhos",
        "quantidade_fornecedores",
        "participacao_financeira_percentual",
        "participacao_fornecedores_percentual",
    ]

    if dados.empty:
        return pd.DataFrame(columns=colunas)

    total = dados["valor_pago"].sum()
    total_fornecedores = dados["cnpj"].nunique()

    resultado = (
        dados.groupby("porte", dropna=False)
        .agg(
            valor_pago=("valor_pago", "sum"),
            quantidade_pagamentos=("valor_pago", "size"),
            quantidade_empenhos=("id_empenho", "nunique"),
            quantidade_fornecedores=("cnpj", "nunique"),
        )
        .reset_index()
    )

    resultado["participacao_financeira_percentual"] = (
        resultado["valor_pago"].apply(
            lambda valor: percentual(valor, total)
        )
    )
    resultado["participacao_fornecedores_percentual"] = (
        resultado["quantidade_fornecedores"].apply(
            lambda qtd: percentual(qtd, total_fornecedores)
        )
    )

    return resultado.sort_values(
        "valor_pago", ascending=False
    ).reset_index(drop=True)[colunas]


def analisar_mpe_vs_demais(dados: pd.DataFrame) -> pd.DataFrame:
    colunas = [
        "grupo",
        "valor_pago",
        "quantidade_pagamentos",
        "quantidade_fornecedores",
        "participacao_financeira_percentual",
    ]

    if dados.empty:
        return pd.DataFrame(columns=colunas)

    resultado = dados.copy()
    resultado["grupo"] = resultado["porte"].apply(
        lambda porte: "MPE" if porte in PORTES_MPE else porte
    )

    total = resultado["valor_pago"].sum()

    agrupado = (
        resultado.groupby("grupo")
        .agg(
            valor_pago=("valor_pago", "sum"),
            quantidade_pagamentos=("valor_pago", "size"),
            quantidade_fornecedores=("cnpj", "nunique"),
        )
        .reset_index()
    )

    agrupado["participacao_financeira_percentual"] = (
        agrupado["valor_pago"].apply(
            lambda valor: percentual(valor, total)
        )
    )

    return agrupado.sort_values(
        "valor_pago", ascending=False
    ).reset_index(drop=True)[colunas]


def analisar_por_porte_separado(
    dados: pd.DataFrame,
) -> dict[str, pd.DataFrame]:
    resultados = {}

    for porte in ("ME", "EPP"):
        parte = dados[dados["porte"] == porte]

        if parte.empty:
            resultados[porte] = pd.DataFrame(
                columns=[
                    "porte",
                    "valor_pago",
                    "quantidade_pagamentos",
                    "quantidade_fornecedores",
                ]
            )
            continue

        resultados[porte] = (
            parte.groupby("porte")
            .agg(
                valor_pago=("valor_pago", "sum"),
                quantidade_pagamentos=("valor_pago", "size"),
                quantidade_fornecedores=("cnpj", "nunique"),
            )
            .reset_index()
        )

    return resultados


# ============================================================
# ANA-03 e ANA-04: NATUREZA DA DESPESA
# ============================================================

def analisar_naturezas(dados: pd.DataFrame) -> pd.DataFrame:
    """
    Despesa pelas 7 naturezas do projeto.

    As 7 categorias sempre aparecem, mesmo com valor zero. Elementos fora
    da lista aparecem como 'OUTRA' (e 'NÃO INFORMADO' quando existir).
    """
    colunas = [
        "elemento",
        "descricao",
        "valor_pago",
        "quantidade_pagamentos",
        "quantidade_fornecedores",
        "participacao_financeira_percentual",
    ]

    base = pd.DataFrame({"elemento": list(NATUREZAS_PROJETO)})

    if dados.empty:
        agregado = pd.DataFrame(
            columns=[
                "elemento",
                "valor_pago",
                "quantidade_pagamentos",
                "quantidade_fornecedores",
            ]
        )
    else:
        agregado = (
            dados.groupby("categoria_elemento")
            .agg(
                valor_pago=("valor_pago", "sum"),
                quantidade_pagamentos=("valor_pago", "size"),
                quantidade_fornecedores=("cnpj", "nunique"),
            )
            .reset_index()
            .rename(columns={"categoria_elemento": "elemento"})
        )

    resultado = base.merge(agregado, on="elemento", how="outer")
    resultado["valor_pago"] = resultado["valor_pago"].fillna(0.0)
    for coluna in ("quantidade_pagamentos", "quantidade_fornecedores"):
        resultado[coluna] = resultado[coluna].fillna(0).astype(int)

    resultado["descricao"] = resultado["elemento"].apply(descricao_elemento)

    total = resultado["valor_pago"].sum()
    resultado["participacao_financeira_percentual"] = (
        resultado["valor_pago"].apply(
            lambda valor: percentual(valor, total)
        )
    )

    return resultado.sort_values(
        ["valor_pago", "elemento"], ascending=[False, True]
    ).reset_index(drop=True)[colunas]


def analisar_natureza_por_porte(dados: pd.DataFrame) -> pd.DataFrame:
    """
    Matriz natureza x porte: valor pago e participação do porte dentro
    de cada natureza. Responde "em que tipo de despesa as MPEs mais
    participam?". A grade é completa (7 naturezas x 4 portes).

    A participação é NaN quando a natureza não tem nenhum valor pago.
    """
    elementos = list(NATUREZAS_PROJETO)

    if not dados.empty:
        for extra in ("OUTRA", "NÃO INFORMADO"):
            if (dados["categoria_elemento"] == extra).any():
                elementos.append(extra)

    grade = pd.MultiIndex.from_product(
        [elementos, PORTES], names=["elemento", "porte"]
    ).to_frame(index=False)

    if dados.empty:
        agregado = pd.DataFrame(
            columns=[
                "elemento", "porte", "valor_pago", "quantidade_pagamentos"
            ]
        )
    else:
        agregado = (
            dados.groupby(["categoria_elemento", "porte"])
            .agg(
                valor_pago=("valor_pago", "sum"),
                quantidade_pagamentos=("valor_pago", "size"),
            )
            .reset_index()
            .rename(columns={"categoria_elemento": "elemento"})
        )

    resultado = grade.merge(agregado, on=["elemento", "porte"], how="left")
    resultado["valor_pago"] = resultado["valor_pago"].fillna(0.0)
    resultado["quantidade_pagamentos"] = (
        resultado["quantidade_pagamentos"].fillna(0).astype(int)
    )
    resultado["descricao"] = resultado["elemento"].apply(descricao_elemento)
    resultado["total_natureza"] = resultado.groupby("elemento")[
        "valor_pago"
    ].transform("sum")
    resultado["participacao_na_natureza_percentual"] = resultado.apply(
        lambda linha: percentual_ou_nan(
            linha["valor_pago"], linha["total_natureza"]
        ),
        axis=1,
    )

    return resultado[
        [
            "elemento",
            "descricao",
            "porte",
            "valor_pago",
            "quantidade_pagamentos",
            "total_natureza",
            "participacao_na_natureza_percentual",
        ]
    ]


def analisar_share_mpe_por_natureza(dados: pd.DataFrame) -> pd.DataFrame:
    """Share financeiro das MPEs (ME + EPP) em cada natureza. Base do KPI-04."""
    matriz = analisar_natureza_por_porte(dados)
    matriz["valor_mpe"] = matriz["valor_pago"].where(
        matriz["porte"].isin(PORTES_MPE)
    )

    resultado = (
        matriz.groupby(["elemento", "descricao"], sort=False)
        .agg(
            valor_total=("valor_pago", "sum"),
            valor_mpe=("valor_mpe", "sum"),
        )
        .reset_index()
    )

    resultado["share_mpe_percentual"] = resultado.apply(
        lambda linha: percentual_ou_nan(
            linha["valor_mpe"], linha["valor_total"]
        ),
        axis=1,
    )

    return resultado


# ============================================================
# ANA-14: ORIGEM DOS FORNECEDORES
# ============================================================

def analisar_origem(dados: pd.DataFrame) -> pd.DataFrame:
    """Origem (LOCAL / CEARÁ / OUTRA UF), calculada na view pelo código IBGE."""
    colunas = [
        "origem",
        "valor_pago",
        "quantidade_pagamentos",
        "quantidade_fornecedores",
        "participacao_financeira_percentual",
    ]

    if dados.empty:
        return pd.DataFrame(columns=colunas)

    resultado = dados.copy()
    resultado["origem"] = resultado["origem"].fillna("NÃO INFORMADO")

    total = resultado["valor_pago"].sum()

    agrupado = (
        resultado.groupby("origem", dropna=False)
        .agg(
            valor_pago=("valor_pago", "sum"),
            quantidade_pagamentos=("valor_pago", "size"),
            quantidade_fornecedores=("cnpj", "nunique"),
        )
        .reset_index()
    )

    agrupado["participacao_financeira_percentual"] = (
        agrupado["valor_pago"].apply(
            lambda valor: percentual(valor, total)
        )
    )

    return agrupado.sort_values(
        "valor_pago", ascending=False
    ).reset_index(drop=True)[colunas]


def analisar_origem_por_porte(
    dados: pd.DataFrame,
) -> pd.DataFrame:
    if dados.empty:
        return pd.DataFrame()

    resultado = (
        dados.groupby(["porte", "origem"], dropna=False)
        .agg(
            valor_pago=("valor_pago", "sum"),
            quantidade_pagamentos=("valor_pago", "size"),
            quantidade_fornecedores=("cnpj", "nunique"),
        )
        .reset_index()
    )

    resultado["total_pago_porte"] = resultado.groupby(
        "porte"
    )["valor_pago"].transform("sum")

    resultado["participacao_financeira_percentual"] = (
        resultado.apply(
            lambda linha: percentual(
                linha["valor_pago"], linha["total_pago_porte"]
            ),
            axis=1,
        )
    )

    return resultado.sort_values(
        ["porte", "valor_pago"],
        ascending=[True, False],
    ).reset_index(drop=True)


# ============================================================
# MUNICÍPIO
# ============================================================

def analisar_por_municipio(dados: pd.DataFrame) -> pd.DataFrame:
    if dados.empty:
        return pd.DataFrame()

    total = dados["valor_pago"].sum()

    resultado = (
        dados.groupby("codigo_municipio", dropna=False)
        .agg(
            valor_pago=("valor_pago", "sum"),
            quantidade_pagamentos=("valor_pago", "size"),
            quantidade_fornecedores=("cnpj", "nunique"),
        )
        .reset_index()
    )

    resultado["participacao_financeira_percentual"] = (
        resultado["valor_pago"].apply(
            lambda valor: percentual(valor, total)
        )
    )

    return resultado.sort_values(
        "valor_pago", ascending=False
    ).reset_index(drop=True)


# ============================================================
# ANA-05 e ANA-06: ÓRGÃO / SECRETARIA E UNIDADE ORÇAMENTÁRIA
# ============================================================

def _analisar_hierarquia_orgao(
    dados: pd.DataFrame, por_unidade: bool
) -> pd.DataFrame:
    chaves = [c for c in ("codigo_orgao", "nome_orgao") if c in dados.columns]
    if por_unidade:
        chaves += [
            c for c in ("codigo_unidade", "nome_unidade")
            if c in dados.columns
        ]

    colunas_saida = chaves + [
        "valor_pago",
        "valor_mpe",
        "share_mpe_percentual",
        "posicao",
    ]

    if dados.empty or not chaves:
        return pd.DataFrame(columns=colunas_saida)

    base = dados.copy()
    base["valor_mpe"] = base["valor_pago"].where(
        base["porte"].isin(PORTES_MPE), 0.0
    )

    resultado = (
        base.groupby(chaves, dropna=False)
        .agg(
            valor_pago=("valor_pago", "sum"),
            valor_mpe=("valor_mpe", "sum"),
        )
        .reset_index()
    )

    resultado["share_mpe_percentual"] = resultado.apply(
        lambda linha: percentual_ou_nan(
            linha["valor_mpe"], linha["valor_pago"]
        ),
        axis=1,
    )

    resultado = resultado.sort_values(
        ["share_mpe_percentual", "valor_pago"],
        ascending=[False, False],
        na_position="last",
    ).reset_index(drop=True)

    resultado["posicao"] = (
        resultado["share_mpe_percentual"]
        .rank(method="min", ascending=False)
    )

    return resultado[colunas_saida]


def analisar_por_orgao(dados: pd.DataFrame) -> pd.DataFrame:
    """
    Valor pago, valor pago a MPEs, share MPE e ranking por órgão/secretaria.
    Retorna vazio se a view não trouxer codigo_orgao/nome_orgao.
    """
    return _analisar_hierarquia_orgao(dados, por_unidade=False)


def analisar_por_unidade(dados: pd.DataFrame) -> pd.DataFrame:
    """Mesmo recorte do órgão, uma camada abaixo (chave órgão + unidade)."""
    return _analisar_hierarquia_orgao(dados, por_unidade=True)


# ============================================================
# ANA-07, ANA-08 e ANA-09: TEMPO
# ============================================================

def analisar_mensal(dados: pd.DataFrame) -> pd.DataFrame:
    """
    Série mensal do valor pago, com acumulado no exercício.
    Meses sem pagamento, entre o primeiro e o último mês dos dados,
    aparecem com zero.
    """
    colunas = [
        "ano",
        "mes",
        "ano_mes",
        "valor_pago",
        "quantidade_pagamentos",
        "valor_acumulado",
        "total_pago_ano",
        "participacao_no_ano_percentual",
    ]

    base = dados.dropna(subset=["data_pagamento"]).copy()

    if base.empty:
        return pd.DataFrame(columns=colunas)

    base["periodo"] = base["data_pagamento"].dt.to_period("M")

    agregado = base.groupby("periodo").agg(
        valor_pago=("valor_pago", "sum"),
        quantidade_pagamentos=("valor_pago", "size"),
    )
    indice = pd.period_range(
        agregado.index.min(), agregado.index.max(), freq="M"
    )
    agregado = agregado.reindex(indice, fill_value=0)

    resultado = agregado.rename_axis("periodo").reset_index()
    resultado["ano"] = resultado["periodo"].dt.year
    resultado["mes"] = resultado["periodo"].dt.month
    resultado["ano_mes"] = resultado["periodo"].astype(str)
    resultado["valor_acumulado"] = resultado.groupby("ano")[
        "valor_pago"
    ].cumsum()
    resultado["total_pago_ano"] = resultado.groupby("ano")[
        "valor_pago"
    ].transform("sum")
    resultado["participacao_no_ano_percentual"] = resultado.apply(
        lambda linha: percentual(
            linha["valor_pago"], linha["total_pago_ano"]
        ),
        axis=1,
    )

    return resultado[colunas]


def analisar_mensal_por_porte(dados: pd.DataFrame) -> pd.DataFrame:
    """Valor pago por mês e porte, com acumulado do exercício por porte."""
    colunas = [
        "ano",
        "mes",
        "ano_mes",
        "porte",
        "valor_pago",
        "quantidade_pagamentos",
        "valor_acumulado",
    ]

    base = dados.dropna(subset=["data_pagamento"]).copy()

    if base.empty:
        return pd.DataFrame(columns=colunas)

    base["periodo"] = base["data_pagamento"].dt.to_period("M")

    agregado = base.groupby(["periodo", "porte"]).agg(
        valor_pago=("valor_pago", "sum"),
        quantidade_pagamentos=("valor_pago", "size"),
    )

    periodos = pd.period_range(
        base["periodo"].min(), base["periodo"].max(), freq="M"
    )
    portes = [p for p in PORTES if p in set(base["porte"])]
    grade = pd.MultiIndex.from_product(
        [periodos, portes], names=["periodo", "porte"]
    )
    agregado = agregado.reindex(grade, fill_value=0)

    resultado = agregado.reset_index()
    resultado["ano"] = resultado["periodo"].dt.year
    resultado["mes"] = resultado["periodo"].dt.month
    resultado["ano_mes"] = resultado["periodo"].astype(str)
    resultado = resultado.sort_values(["porte", "ano", "mes"])
    resultado["valor_acumulado"] = resultado.groupby(["porte", "ano"])[
        "valor_pago"
    ].cumsum()

    return resultado.sort_values(
        ["ano", "mes", "porte"]
    ).reset_index(drop=True)[colunas]


def analisar_anual(dados: pd.DataFrame) -> pd.DataFrame:
    """
    Totais por ano com variação absoluta e percentual em relação ao ano
    anterior. Anos sem pagamento dentro do intervalo entram com zero; a
    variação percentual é NaN quando o ano anterior é zero (sem divisão
    por zero).
    """
    colunas = [
        "ano",
        "valor_pago",
        "quantidade_pagamentos",
        "quantidade_fornecedores",
        "participacao_financeira_percentual",
        "variacao_absoluta",
        "variacao_percentual",
    ]

    base = dados.dropna(subset=["data_pagamento"]).copy()

    if base.empty:
        return pd.DataFrame(columns=colunas)

    base["ano"] = base["data_pagamento"].dt.year
    total = base["valor_pago"].sum()

    agregado = base.groupby("ano").agg(
        valor_pago=("valor_pago", "sum"),
        quantidade_pagamentos=("valor_pago", "size"),
        quantidade_fornecedores=("cnpj", "nunique"),
    )
    agregado = agregado.reindex(
        range(int(agregado.index.min()), int(agregado.index.max()) + 1),
        fill_value=0,
    )

    resultado = agregado.rename_axis("ano").reset_index()
    resultado["participacao_financeira_percentual"] = (
        resultado["valor_pago"].apply(
            lambda valor: percentual(valor, total)
        )
    )
    resultado["variacao_absoluta"] = resultado["valor_pago"].diff()
    resultado["variacao_percentual"] = [
        variacao_percentual(atual, anterior)
        for atual, anterior in zip(
            resultado["valor_pago"], resultado["valor_pago"].shift(1)
        )
    ]

    return resultado[colunas]


def analisar_share_mpe_anual(dados: pd.DataFrame) -> pd.DataFrame:
    """
    Share financeiro das MPEs por ano, com variação em pontos percentuais,
    e variação absoluta/percentual do valor pago a MPEs. Base do KPI-07.
    """
    colunas = [
        "ano",
        "valor_total",
        "valor_mpe",
        "share_mpe_percentual",
        "variacao_share_pp",
        "variacao_valor_mpe_absoluta",
        "variacao_valor_mpe_percentual",
    ]

    base = dados.dropna(subset=["data_pagamento"]).copy()

    if base.empty:
        return pd.DataFrame(columns=colunas)

    base["ano"] = base["data_pagamento"].dt.year
    base["valor_mpe"] = base["valor_pago"].where(
        base["porte"].isin(PORTES_MPE), 0.0
    )

    agregado = base.groupby("ano").agg(
        valor_total=("valor_pago", "sum"),
        valor_mpe=("valor_mpe", "sum"),
    )
    agregado = agregado.reindex(
        range(int(agregado.index.min()), int(agregado.index.max()) + 1),
        fill_value=0,
    )

    resultado = agregado.rename_axis("ano").reset_index()
    resultado["share_mpe_percentual"] = resultado.apply(
        lambda linha: percentual_ou_nan(
            linha["valor_mpe"], linha["valor_total"]
        ),
        axis=1,
    )
    resultado["variacao_share_pp"] = resultado[
        "share_mpe_percentual"
    ].diff()
    resultado["variacao_valor_mpe_absoluta"] = resultado[
        "valor_mpe"
    ].diff()
    resultado["variacao_valor_mpe_percentual"] = [
        variacao_percentual(atual, anterior)
        for atual, anterior in zip(
            resultado["valor_mpe"], resultado["valor_mpe"].shift(1)
        )
    ]

    return resultado[colunas]


def analisar_porte_anual(dados: pd.DataFrame) -> pd.DataFrame:
    if dados.empty:
        return pd.DataFrame()

    resultado = dados.dropna(subset=["data_pagamento"]).copy()
    resultado["ano"] = resultado["data_pagamento"].dt.year

    agrupado = (
        resultado.groupby(["ano", "porte"])
        .agg(
            valor_pago=("valor_pago", "sum"),
            quantidade_pagamentos=("valor_pago", "size"),
            quantidade_fornecedores=("cnpj", "nunique"),
        )
        .reset_index()
    )

    agrupado["total_pago_ano"] = agrupado.groupby(
        "ano"
    )["valor_pago"].transform("sum")

    agrupado["participacao_financeira_percentual"] = (
        agrupado.apply(
            lambda linha: percentual(
                linha["valor_pago"], linha["total_pago_ano"]
            ),
            axis=1,
        )
    )

    return agrupado.sort_values(
        ["ano", "porte"]
    ).reset_index(drop=True)


def analisar_mpe_anual(dados: pd.DataFrame) -> pd.DataFrame:
    mpe = dados[dados["porte"].isin(PORTES_MPE)].copy()
    return analisar_porte_anual(mpe)


def analisar_sazonalidade(dados: pd.DataFrame) -> pd.DataFrame:
    """
    Concentração do valor pago por trimestre, por ano e porte.

    Índice de sazonalidade = valor do trimestre ÷ média trimestral do
    ano/porte × 100. Valor 100 significa trimestre na média; acima de 100,
    trimestre mais forte que a média. NaN se o ano/porte não tem valor.
    """
    colunas = [
        "ano",
        "porte",
        "trimestre",
        "valor_pago",
        "participacao_trimestral_percentual",
        "indice_sazonalidade",
    ]

    base = dados.dropna(subset=["data_pagamento"]).copy()

    if base.empty:
        return pd.DataFrame(columns=colunas)

    base["ano"] = base["data_pagamento"].dt.year
    base["trimestre"] = base["data_pagamento"].dt.quarter

    agregado = base.groupby(["ano", "porte", "trimestre"]).agg(
        valor_pago=("valor_pago", "sum")
    )

    anos = sorted(base["ano"].unique())
    portes = [p for p in PORTES if p in set(base["porte"])]
    grade = pd.MultiIndex.from_product(
        [anos, portes, [1, 2, 3, 4]], names=["ano", "porte", "trimestre"]
    )
    resultado = agregado.reindex(grade, fill_value=0.0).reset_index()

    resultado["total_ano_porte"] = resultado.groupby(["ano", "porte"])[
        "valor_pago"
    ].transform("sum")
    resultado["participacao_trimestral_percentual"] = resultado.apply(
        lambda linha: percentual_ou_nan(
            linha["valor_pago"], linha["total_ano_porte"]
        ),
        axis=1,
    )
    resultado["indice_sazonalidade"] = resultado.apply(
        lambda linha: percentual_ou_nan(
            linha["valor_pago"], linha["total_ano_porte"] / 4
        ),
        axis=1,
    )

    return resultado[colunas]


def analisar_peso_dezembro(dados: pd.DataFrame) -> pd.DataFrame:
    """
    Peso de dezembro no valor pago do ano, por porte (corrida de fim de
    exercício). Com pagamentos uniformes, o esperado seria cerca de 8,33%.
    """
    colunas = [
        "ano",
        "porte",
        "valor_dezembro",
        "valor_ano",
        "peso_dezembro_percentual",
    ]

    base = dados.dropna(subset=["data_pagamento"]).copy()

    if base.empty:
        return pd.DataFrame(columns=colunas)

    base["ano"] = base["data_pagamento"].dt.year
    base["valor_dezembro"] = base["valor_pago"].where(
        base["data_pagamento"].dt.month == 12, 0.0
    )

    resultado = (
        base.groupby(["ano", "porte"])
        .agg(
            valor_dezembro=("valor_dezembro", "sum"),
            valor_ano=("valor_pago", "sum"),
        )
        .reset_index()
    )
    resultado["peso_dezembro_percentual"] = resultado.apply(
        lambda linha: percentual_ou_nan(
            linha["valor_dezembro"], linha["valor_ano"]
        ),
        axis=1,
    )

    return resultado[colunas]


# ============================================================
# ANA-10: EXECUÇÃO (EMPENHADO x PAGO)
# ============================================================

def analisar_execucao(
    dados: pd.DataFrame, por: str = "porte"
) -> pd.DataFrame:
    """
    Taxa de execução (pago ÷ empenhado) por porte, natureza ou órgão.

    O empenhado é contado uma vez por id_empenho. Atenção: a view só traz
    empenhos que tiveram pagamento líquido, então empenhos sem nenhum
    pagamento não entram no denominador e a taxa tende a ser otimista.
    """
    colunas = [
        "grupo",
        "quantidade_empenhos",
        "valor_empenhado",
        "valor_pago",
        "taxa_execucao_percentual",
    ]

    chave = _AGRUPAMENTOS.get(por)
    if chave is None:
        raise ValueError(f"Agrupamento inválido: {por!r}. Use {list(_AGRUPAMENTOS)}.")

    if (
        dados.empty
        or chave not in dados.columns
        or "valor_empenhado" not in dados.columns
        or dados["id_empenho"].isna().all()
    ):
        return pd.DataFrame(columns=colunas)

    base = dados.dropna(subset=["id_empenho"])

    por_empenho = (
        base.groupby("id_empenho")
        .agg(
            grupo=(chave, "first"),
            valor_empenhado=("valor_empenhado", "first"),
            valor_pago=("valor_pago", "sum"),
        )
        .reset_index()
    )
    por_empenho["grupo"] = por_empenho["grupo"].fillna("NÃO INFORMADO")

    resultado = (
        por_empenho.groupby("grupo")
        .agg(
            quantidade_empenhos=("id_empenho", "size"),
            valor_empenhado=("valor_empenhado", "sum"),
            valor_pago=("valor_pago", "sum"),
        )
        .reset_index()
    )
    resultado["taxa_execucao_percentual"] = resultado.apply(
        lambda linha: percentual_ou_nan(
            linha["valor_pago"], linha["valor_empenhado"]
        ),
        axis=1,
    )

    return resultado.sort_values(
        "valor_pago", ascending=False
    ).reset_index(drop=True)[colunas]


# ============================================================
# ANA-11 e ANA-12: PRAZO E RESTOS A PAGAR
# ============================================================

def analisar_prazo_pagamento(
    dados: pd.DataFrame, por: str = "porte"
) -> pd.DataFrame:
    """
    Dias entre a emissão do empenho e o pagamento: média, mediana e p90
    por porte, natureza ou órgão. A mediana é a medida principal (robusta).

    Prazos negativos são excluídos do cálculo e contados em
    gerar_diagnostico (campo prazos_negativos).
    """
    colunas = [
        "grupo",
        "quantidade_pagamentos",
        "media_dias",
        "mediana_dias",
        "p90_dias",
    ]

    chave = _AGRUPAMENTOS.get(por)
    if chave is None:
        raise ValueError(f"Agrupamento inválido: {por!r}. Use {list(_AGRUPAMENTOS)}.")

    if (
        dados.empty
        or "prazo_pagamento_dias" not in dados.columns
        or chave not in dados.columns
    ):
        return pd.DataFrame(columns=colunas)

    base = dados[[chave, "prazo_pagamento_dias"]].copy()
    base["prazo_pagamento_dias"] = pd.to_numeric(
        base["prazo_pagamento_dias"], errors="coerce"
    )
    base = base[base["prazo_pagamento_dias"] >= 0]
    base[chave] = base[chave].fillna("NÃO INFORMADO")

    if base.empty:
        return pd.DataFrame(columns=colunas)

    resultado = (
        base.groupby(chave)
        .agg(
            quantidade_pagamentos=("prazo_pagamento_dias", "count"),
            media_dias=("prazo_pagamento_dias", "mean"),
            mediana_dias=("prazo_pagamento_dias", "median"),
            p90_dias=("prazo_pagamento_dias", lambda s: s.quantile(0.9)),
        )
        .reset_index()
        .rename(columns={chave: "grupo"})
    )

    return resultado[colunas]


def analisar_restos_a_pagar(dados: pd.DataFrame) -> pd.DataFrame:
    """
    Pagamentos feitos em ano posterior ao exercício do orçamento.

    participacao_no_porte_percentual: fatia do total pago do porte.
    participacao_nos_restos_percentual: fatia do porte no total de restos
    a pagar (preenchida só nas linhas restos_a_pagar = True).
    """
    colunas = [
        "porte",
        "restos_a_pagar",
        "valor_pago",
        "quantidade_pagamentos",
        "participacao_no_porte_percentual",
        "participacao_nos_restos_percentual",
    ]

    if dados.empty or "restos_a_pagar" not in dados.columns:
        return pd.DataFrame(columns=colunas)

    resultado = dados.copy()
    resultado["restos_a_pagar"] = _como_bool(resultado["restos_a_pagar"])

    agrupado = (
        resultado.groupby(["porte", "restos_a_pagar"])
        .agg(
            valor_pago=("valor_pago", "sum"),
            quantidade_pagamentos=("valor_pago", "size"),
        )
        .reset_index()
    )

    total_porte = agrupado.groupby("porte")["valor_pago"].transform("sum")
    agrupado["participacao_no_porte_percentual"] = [
        percentual_ou_nan(valor, total)
        for valor, total in zip(agrupado["valor_pago"], total_porte)
    ]

    total_restos = agrupado.loc[
        agrupado["restos_a_pagar"], "valor_pago"
    ].sum()
    agrupado["participacao_nos_restos_percentual"] = [
        percentual_ou_nan(valor, total_restos) if restos else float("nan")
        for valor, restos in zip(
            agrupado["valor_pago"], agrupado["restos_a_pagar"]
        )
    ]

    return agrupado[colunas]


# ============================================================
# ANA-13: CONCENTRAÇÃO DE FORNECEDORES
# ============================================================

def analisar_concentracao(
    dados: pd.DataFrame, top_n: int | None = None
) -> pd.DataFrame:
    """
    Ranking de fornecedores por valor pago, com participação acumulada
    (curva ABC/Pareto). `dentro_de_80_percent` marca os fornecedores que
    são necessários para somar 80% do valor. `top_n` limita o resultado.
    """
    colunas = [
        "posicao",
        "cnpj",
        "razao_social",
        "porte",
        "valor_pago",
        "quantidade_pagamentos",
        "participacao_financeira_percentual",
        "participacao_acumulada_percentual",
        "dentro_de_80_percent",
    ]

    if dados.empty:
        return pd.DataFrame(columns=colunas)

    resultado = (
        dados.groupby(["cnpj", "razao_social", "porte"], dropna=False)
        .agg(
            valor_pago=("valor_pago", "sum"),
            quantidade_pagamentos=("valor_pago", "size"),
        )
        .reset_index()
        .sort_values("valor_pago", ascending=False)
        .reset_index(drop=True)
    )

    total = resultado["valor_pago"].sum()

    resultado["posicao"] = resultado.index + 1
    resultado["participacao_financeira_percentual"] = (
        resultado["valor_pago"].apply(
            lambda valor: percentual(valor, total)
        )
    )
    resultado["participacao_acumulada_percentual"] = resultado[
        "participacao_financeira_percentual"
    ].cumsum()
    # Fornecedor entra nos 80% se o acumulado ANTES dele ainda é < 80%.
    anterior = (
        resultado["participacao_acumulada_percentual"]
        - resultado["participacao_financeira_percentual"]
    )
    resultado["dentro_de_80_percent"] = anterior < 80

    if top_n is not None:
        resultado = resultado.head(int(top_n))

    return resultado[colunas]


def _faixa_hhi(hhi: float) -> str:
    if pd.isna(hhi):
        return "Sem dados"
    if hhi < 1500:
        return "Baixa concentração (< 1.500)"
    if hhi <= 2500:
        return "Concentração moderada (1.500 a 2.500)"
    return "Alta concentração (> 2.500)"


def calcular_indicadores_concentracao(valores: pd.Series) -> dict[str, Any]:
    """
    Indicadores de concentração a partir do valor pago por fornecedor.

    HHI = soma de (share_i x 100)², na escala 0 a 10.000.
    top10 = % do valor nos 10 maiores. cnpjs_para_80 = quantos
    fornecedores somam 80% do valor.
    """
    valores = valores[valores > 0].sort_values(ascending=False)
    total = valores.sum()

    if valores.empty or not total:
        return {
            "quantidade_fornecedores": 0,
            "valor_pago": 0.0,
            "hhi": float("nan"),
            "top10_percentual": float("nan"),
            "cnpjs_para_80_percent": 0,
            "cnpjs_80_percentual_dos_fornecedores": float("nan"),
            "faixa_hhi": "Sem dados",
        }

    shares = valores / total
    hhi = float(((shares * 100) ** 2).sum())
    acumulado = shares.cumsum()
    cnpjs_80 = int((acumulado < 0.8).sum()) + 1
    cnpjs_80 = min(cnpjs_80, len(valores))

    return {
        "quantidade_fornecedores": int(len(valores)),
        "valor_pago": float(total),
        "hhi": hhi,
        "top10_percentual": float(valores.head(10).sum() / total * 100),
        "cnpjs_para_80_percent": cnpjs_80,
        "cnpjs_80_percentual_dos_fornecedores": cnpjs_80 / len(valores) * 100,
        "faixa_hhi": _faixa_hhi(hhi),
    }


def analisar_hhi(dados: pd.DataFrame) -> pd.DataFrame:
    """HHI, top 10 e curva 80% do mercado, geral e por natureza."""
    colunas = [
        "grupo",
        "descricao",
        "quantidade_fornecedores",
        "valor_pago",
        "hhi",
        "top10_percentual",
        "cnpjs_para_80_percent",
        "cnpjs_80_percentual_dos_fornecedores",
        "faixa_hhi",
    ]

    if dados.empty:
        return pd.DataFrame(columns=colunas)

    linhas = []

    por_cnpj = dados.groupby("cnpj", dropna=False)["valor_pago"].sum()
    linhas.append(
        {"grupo": "GERAL", "descricao": "Todas as naturezas",
         **calcular_indicadores_concentracao(por_cnpj)}
    )

    for elemento, parte in dados.groupby("categoria_elemento"):
        por_cnpj = parte.groupby("cnpj", dropna=False)["valor_pago"].sum()
        linhas.append(
            {"grupo": elemento, "descricao": descricao_elemento(elemento),
             **calcular_indicadores_concentracao(por_cnpj)}
        )

    return pd.DataFrame(linhas)[colunas]


# ============================================================
# ANA-18: FAIXAS DE VALOR POR EMPENHO
# ============================================================

def analisar_faixas_valor(dados: pd.DataFrame) -> pd.DataFrame:
    """
    Empenhos por faixa de valor e porte. A faixa usa o valor_empenhado,
    contado uma vez por id_empenho. `ate_limite_lc123` marca as faixas
    até R$ 80 mil (proxy da reserva do art. 48, I, da LC 123/2006; a regra
    legal vale para licitações, não para empenhos).
    """
    colunas = [
        "faixa",
        "porte",
        "quantidade_empenhos",
        "valor_empenhado",
        "valor_pago",
        "ate_limite_lc123",
    ]

    if (
        dados.empty
        or "valor_empenhado" not in dados.columns
        or dados["id_empenho"].isna().all()
    ):
        return pd.DataFrame(columns=colunas)

    por_empenho = (
        dados.dropna(subset=["id_empenho"])
        .groupby("id_empenho")
        .agg(
            porte=("porte", "first"),
            valor_empenhado=("valor_empenhado", "first"),
            valor_pago=("valor_pago", "sum"),
        )
        .reset_index()
    )

    limites = [float("-inf")] + [limite for limite, _ in FAIXAS_VALOR]
    rotulos = [rotulo for _, rotulo in FAIXAS_VALOR]
    por_empenho["faixa"] = pd.cut(
        por_empenho["valor_empenhado"],
        bins=limites,
        labels=rotulos,
        right=True,
    )

    agregado = (
        por_empenho.groupby(["faixa", "porte"], observed=False)
        .agg(
            quantidade_empenhos=("id_empenho", "size"),
            valor_empenhado=("valor_empenhado", "sum"),
            valor_pago=("valor_pago", "sum"),
        )
        .reset_index()
    )

    grade = pd.MultiIndex.from_product(
        [rotulos, PORTES], names=["faixa", "porte"]
    ).to_frame(index=False)
    agregado["faixa"] = agregado["faixa"].astype(str)
    resultado = grade.merge(agregado, on=["faixa", "porte"], how="left")
    resultado["quantidade_empenhos"] = (
        resultado["quantidade_empenhos"].fillna(0).astype(int)
    )
    for coluna in ("valor_empenhado", "valor_pago"):
        resultado[coluna] = resultado[coluna].fillna(0.0)

    faixas_ate_limite = {
        rotulo for limite, rotulo in FAIXAS_VALOR if limite <= LIMITE_LC123
    }
    resultado["ate_limite_lc123"] = resultado["faixa"].isin(
        faixas_ate_limite
    )

    return resultado[colunas]


# ============================================================
# ANA-22: DIAGNÓSTICO
# ============================================================

def gerar_diagnostico(
    dados: pd.DataFrame,
    relatorio: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """
    Diagnóstico de qualidade dos dados lidos da view.

    `relatorio` é opcional: se for passado o último relatório da limpeza
    (ex.: retorno de get_ultimo_relatorio), ele é anexado ao diagnóstico.
    """
    if dados.empty:
        resultado = {
            "quantidade_registros": 0,
            "valor_pago_total": 0.0,
            "mensagem": "Nenhum registro encontrado para os filtros.",
        }
        if relatorio is not None:
            resultado["relatorio_limpeza"] = relatorio
        return resultado

    total = float(dados["valor_pago"].sum())
    valor_desconhecido = float(
        dados.loc[dados["porte"] == "NÃO INFORMADO", "valor_pago"].sum()
    )

    prazos_negativos = None
    if "prazo_pagamento_dias" in dados.columns:
        prazos = pd.to_numeric(
            dados["prazo_pagamento_dias"], errors="coerce"
        )
        prazos_negativos = int((prazos < 0).sum())

    resultado = {
        "quantidade_registros": int(len(dados)),
        "valor_pago_total": total,
        "quantidade_cnpjs_ausentes": int(dados["cnpj"].isna().sum()),
        "quantidade_datas_ausentes": int(
            dados["data_pagamento"].isna().sum()
        ),
        "quantidade_municipios_ausentes": int(
            dados["codigo_municipio"].isna().sum()
        ),
        "quantidade_me": int((dados["porte"] == "ME").sum()),
        "quantidade_epp": int((dados["porte"] == "EPP").sum()),
        "quantidade_demais": int((dados["porte"] == "DEMAIS").sum()),
        "quantidade_nao_informado": int(
            (dados["porte"] == "NÃO INFORMADO").sum()
        ),
        "valor_porte_desconhecido": valor_desconhecido,
        "valor_porte_desconhecido_percentual": percentual(
            valor_desconhecido, total
        ),
        "cobertura_cadastral_percentual": (
            100 - percentual(valor_desconhecido, total) if total else 0.0
        ),
        "quantidade_elementos_fora_das_7_naturezas": int(
            (dados["categoria_elemento"] == "OUTRA").sum()
        ),
        "prazos_negativos": prazos_negativos,
    }

    if relatorio is not None:
        resultado["relatorio_limpeza"] = relatorio

    return resultado


# ============================================================
# ANA-23: REGISTRO DE ANÁLISES
# ============================================================

# Cada análise é acessível por nome e recebe o DataFrame já preparado.
ANALISES: dict[str, Callable[[pd.DataFrame], Any]] = {
    "por_porte": analisar_por_porte,
    "mpe_vs_demais": analisar_mpe_vs_demais,
    "por_porte_separado": analisar_por_porte_separado,
    "naturezas": analisar_naturezas,
    "natureza_por_porte": analisar_natureza_por_porte,
    "share_mpe_por_natureza": analisar_share_mpe_por_natureza,
    "origem": analisar_origem,
    "origem_por_porte": analisar_origem_por_porte,
    "por_municipio": analisar_por_municipio,
    "por_orgao": analisar_por_orgao,
    "por_unidade": analisar_por_unidade,
    "mensal": analisar_mensal,
    "mensal_por_porte": analisar_mensal_por_porte,
    "anual": analisar_anual,
    "share_mpe_anual": analisar_share_mpe_anual,
    "porte_anual": analisar_porte_anual,
    "mpe_anual": analisar_mpe_anual,
    "sazonalidade": analisar_sazonalidade,
    "peso_dezembro": analisar_peso_dezembro,
    "execucao_por_porte": lambda d: analisar_execucao(d, "porte"),
    "execucao_por_natureza": lambda d: analisar_execucao(d, "natureza"),
    "execucao_por_orgao": lambda d: analisar_execucao(d, "orgao"),
    "prazo_pagamento": lambda d: analisar_prazo_pagamento(d, "porte"),
    "prazo_por_natureza": lambda d: analisar_prazo_pagamento(d, "natureza"),
    "prazo_por_orgao": lambda d: analisar_prazo_pagamento(d, "orgao"),
    "restos_a_pagar": analisar_restos_a_pagar,
    "concentracao_fornecedores": analisar_concentracao,
    "concentracao_hhi": analisar_hhi,
    "faixas_valor": analisar_faixas_valor,
}


def _carregar_dados(
    municipio: str | None,
    data_inicio: str | None,
    data_fim: str | None,
    exercicio: int | None,
) -> pd.DataFrame:
    filtro = FiltroDespesa(
        municipio=municipio,
        data_inicio=data_inicio,
        data_fim=data_fim,
        exercicio=exercicio,
    )
    return preparar_dados(get_fato_despesa(filtro))


def executar_analise(
    nome: str,
    municipio: str | None = None,
    data_inicio: str | None = None,
    data_fim: str | None = None,
    exercicio: int | None = None,
) -> Any:
    """
    Executa uma única análise pelo nome (ver ANALISES).

    Levanta AnaliseDesconhecidaError se o nome não existir e SemDadosError
    se os filtros não retornarem registros; a rota pode traduzir o segundo
    em HTTP 404.
    """
    if nome not in ANALISES:
        raise AnaliseDesconhecidaError(
            f"Análise '{nome}' não existe. Disponíveis: "
            + ", ".join(sorted(ANALISES))
        )

    dados = _carregar_dados(municipio, data_inicio, data_fim, exercicio)

    if dados.empty:
        raise SemDadosError("Nenhum registro encontrado para os filtros.")

    return ANALISES[nome](dados)


# ============================================================
# EXECUÇÃO PRINCIPAL
# ============================================================

def executar_analises(
    municipio: str | None = None,
    data_inicio: str | None = None,
    data_fim: str | None = None,
    exercicio: int | None = None,
    relatorio: dict[str, Any] | None = None,
) -> dict[str, Any]:
    dados = _carregar_dados(municipio, data_inicio, data_fim, exercicio)

    dados_me = dados[dados["porte"] == "ME"].copy()
    dados_epp = dados[dados["porte"] == "EPP"].copy()
    dados_mpe = dados[dados["porte"].isin(PORTES_MPE)].copy()

    resultados: dict[str, Any] = {
        "dados": dados,
        "diagnostico": gerar_diagnostico(dados, relatorio),
    }

    for nome, funcao in ANALISES.items():
        resultados[nome] = funcao(dados)

    resultados.update(
        {
            "me": dados_me,
            "epp": dados_epp,
            "mpe": dados_mpe,
            "naturezas_me": analisar_naturezas(dados_me),
            "naturezas_epp": analisar_naturezas(dados_epp),
            "origem_me": analisar_origem(dados_me),
            "origem_epp": analisar_origem(dados_epp),
        }
    )

    return resultados


if __name__ == "__main__":
    resultados = executar_analises()

    print("\n=== DIAGNÓSTICO ===")
    print(resultados["diagnostico"])

    for nome, tabela in resultados.items():
        if isinstance(tabela, pd.DataFrame):
            print(f"\n=== {nome.upper()} ===")
            print(tabela.to_string(index=False))