# ============================================================
# ANÁLISES DE COMPRAS DE MPE
# Tabelas: itens_licitacao, dotacoes, empresas
# ============================================================

import pandas as pd
import numpy as np

from database.get_db import (
    get_dotacoes,              # Tabela de dotações
    get_empresas,              # Tabela de empresas
    get_itens_licitacao,       # Tabela de itens
    get_db,                    # Traz as 3 tabelas
    get_itens_com_empresa      # Tabela item + empresa
)


# ============================================================
# 1. CONFIGURAÇÕES
# ============================================================

# Naturezas previstas no projeto.
# A chave é o código de elemento extraído/normalizado.
NATUREZAS_PROJETO = {
    "30": "Material de consumo",
    "32": "Material, bem ou serviço para distribuição gratuita",
    "35": "Serviços de consultoria",
    "39": "Outros serviços de terceiros - pessoa jurídica",
    "40": "Serviços de tecnologia da informação e comunicação",
    "51": "Obras e instalações",
    "52": "Equipamentos e material permanente",
}

# Ajuste aqui se a classificação de porte vier com outros valores.
CLASSIFICACOES_MPE = {
    "ME": "MPE",
    "MICROEMPRESA": "MPE",
    "MICRO EMPRESA": "MPE",
    "EPP": "MPE",
    "EMPRESA DE PEQUENO PORTE": "MPE",
    "PEQUENO PORTE": "MPE",
    "MPE": "MPE",
    "DEMAIS": "OUTROS",
    "OUTROS": "OUTROS",
    "NAO MPE": "OUTROS",
    "NÃO MPE": "OUTROS",
}


# ============================================================
# 2. FUNÇÕES AUXILIARES
# ============================================================

def exigir_colunas(df, colunas, nome_tabela):
    """Verifica se as colunas necessárias existem no DataFrame."""
    faltantes = [col for col in colunas if col not in df.columns]

    if faltantes:
        raise ValueError(
            f"Faltam colunas em {nome_tabela}: {faltantes}. "
            f"Colunas disponíveis: {list(df.columns)}"
        )


def normalizar_chave(serie):
    """
    Normaliza códigos e identificadores usados em junções.
    Ex.: 123.0 vira '123'.
    """
    return (
        serie.astype("string")
        .str.strip()
        .str.replace(r"\.0$", "", regex=True)
    )


def converter_valor(serie):
    """
    Converte valores numéricos para número.
    Também tenta tratar strings no formato brasileiro:
    '1.234,56' -> 1234.56
    """
    if pd.api.types.is_numeric_dtype(serie):
        return pd.to_numeric(serie, errors="coerce")

    texto = serie.astype("string").str.strip()
    texto = texto.str.replace("R$", "", regex=False)
    texto = texto.str.replace(" ", "", regex=False)

    # Se houver vírgula, considera-se que o formato é brasileiro.
    tem_virgula = texto.str.contains(",", na=False)

    texto.loc[tem_virgula] = (
        texto.loc[tem_virgula]
        .str.replace(".", "", regex=False)
        .str.replace(",", ".", regex=False)
    )

    return pd.to_numeric(texto, errors="coerce")


def normalizar_classificacao(coluna):
    """
    Agrupa classificações de porte em MPE, OUTROS
    ou NÃO INFORMADO.
    """
    texto = (
        coluna.astype("string")
        .str.strip()
        .str.upper()
    )

    resultado = texto.copy()

    # Identifica classificações que indicam MPE.
    eh_mpe = texto.str.contains(
        r"\b(ME|EPP|MPE)\b",
        regex=True,
        na=False
    )

    resultado.loc[eh_mpe] = "MPE"

    # Valores vazios ou nulos.
    resultado.loc[
        texto.isna() | (texto == "")
    ] = "NÃO INFORMADO"

    # Tudo que não foi identificado como MPE.
    resultado.loc[
        ~eh_mpe & texto.notna() & (texto != "")
    ] = "OUTROS"

    return resultado


def normalizar_codigo_elemento(serie):
    """
    Extrai o elemento da despesa a partir do código.

    Exemplos:
    33903000 -> 30
    33903200 -> 32
    44905100 -> 51

    Se o valor já for um código curto, como 30, mantém o código.
    """
    codigo = (
        serie.astype("string")
        .str.strip()
        .str.replace(r"\.0$", "", regex=True)
        .str.replace(r"\D", "", regex=True)
    )

    resultado = codigo.copy()

    codigo_longo = codigo.str.len().ge(6)

    resultado.loc[codigo_longo] = (
        codigo.loc[codigo_longo].str.slice(-4, -2)
    )

    return resultado


def percentual(parte, total):
    """Calcula percentual sem divisão por zero."""
    if pd.isna(total) or total == 0:
        return 0.0

    return (parte / total) * 100


def filtrar_por_periodo(
    df,
    coluna_data,
    data_inicio=None,
    data_fim=None
):
    """Filtra por intervalo de datas, incluindo as duas extremidades."""
    if data_inicio is None and data_fim is None:
        return df.copy()

    resultado = df.copy()

    resultado[coluna_data] = pd.to_datetime(
        resultado[coluna_data],
        errors="coerce"
    )

    if data_inicio is not None:
        inicio = pd.to_datetime(data_inicio)

        resultado = resultado[
            resultado[coluna_data] >= inicio
        ]

    if data_fim is not None:
        fim = pd.to_datetime(data_fim)

        # Inclui todo o dia informado como data final.
        fim = (
            fim
            + pd.Timedelta(days=1)
            - pd.Timedelta(microseconds=1)
        )

        resultado = resultado[
            resultado[coluna_data] <= fim
        ]

    return resultado


# ============================================================
# 3. PREPARAÇÃO DOS DADOS
# ============================================================

def preparar_dados(itens, dotacoes, empresas):

    exigir_colunas(
        itens,
        [
            "codigo_municipio",
            "numero_licitacao",
            "data_licitacao",
            "valor_vencedor",
            "cnpj_vencedor",
        ],
        "itens_licitacao"
    )

    exigir_colunas(
        dotacoes,
        [
            "codigo_municipio",
            "numero_licitacao",
            "exercicio_orcamento",
            "codigo_elemento_despesa",
            "elemento_despesa",
            "valor_dotacao",
        ],
        "dotacoes"
    )

    exigir_colunas(
        empresas,
        [
            "cnpj",
            "municipio",
            "uf",
            "porte_empresa",
            "classificacao_mpe",
        ],
        "empresas"
    )

    itens = itens.copy()
    dotacoes = dotacoes.copy()
    empresas = empresas.copy()

    # Padroniza chaves para evitar problemas de tipo nas junções.
    itens["codigo_municipio"] = normalizar_chave(
        itens["codigo_municipio"]
    )

    dotacoes["codigo_municipio"] = normalizar_chave(
        dotacoes["codigo_municipio"]
    )

    itens["numero_licitacao"] = normalizar_chave(
        itens["numero_licitacao"]
    )

    dotacoes["numero_licitacao"] = normalizar_chave(
        dotacoes["numero_licitacao"]
    )

    itens["cnpj_vencedor"] = normalizar_chave(
        itens["cnpj_vencedor"]
    )

    empresas["cnpj"] = normalizar_chave(
        empresas["cnpj"]
    )

    # Converte valores financeiros.
    itens["valor_vencedor"] = converter_valor(
        itens["valor_vencedor"]
    )

    dotacoes["valor_dotacao"] = converter_valor(
        dotacoes["valor_dotacao"]
    )

    # Data e dimensões de tempo.
    itens["data_licitacao"] = pd.to_datetime(
        itens["data_licitacao"],
        errors="coerce"
    )

    itens["ano"] = (
        itens["data_licitacao"]
        .dt.year
        .astype("Int64")
    )

    itens["mes"] = (
        itens["data_licitacao"]
        .dt.to_period("M")
        .astype("string")
    )

    # Porte da empresa: usa classificacao_mpe como informação principal.
    empresas["tipo_empresa"] = normalizar_classificacao(
        empresas["classificacao_mpe"]
    )

    # Evita multiplicação de itens causada por CNPJs repetidos
    # na tabela empresas.
    duplicados = empresas["cnpj"].duplicated(
        keep=False
    )

    if duplicados.any():
        exemplos = (
            empresas.loc[
                duplicados,
                "cnpj"
            ]
            .dropna()
            .unique()[:10]
        )

        raise ValueError(
            "A tabela empresas possui CNPJs duplicados. "
            "Resolva a duplicidade antes do merge para evitar "
            f"inflar os valores. Exemplos: {list(exemplos)}"
        )

    colunas_empresa = [
        "cnpj",
        "razao_social",
        "nome_fantasia",
        "municipio",
        "uf",
        "porte_empresa",
        "classificacao_mpe",
        "tipo_empresa",
    ]

    # Se alguma coluna opcional não existir,
    # não tenta selecioná-la.
    colunas_empresa = [
        col
        for col in colunas_empresa
        if col in empresas.columns
    ]

    dados = itens.merge(
        empresas[colunas_empresa],
        left_on="cnpj_vencedor",
        right_on="cnpj",
        how="left",
        validate="many_to_one"
    )

    dados["tipo_empresa"] = (
        dados["tipo_empresa"]
        .fillna("NÃO INFORMADO")
    )

    # Elemento normalizado para uso na análise de natureza.
    dotacoes["elemento_normalizado"] = (
        normalizar_codigo_elemento(
            dotacoes["codigo_elemento_despesa"]
        )
    )

    dotacoes["descricao_natureza"] = (
        dotacoes["elemento_normalizado"]
        .map(NATUREZAS_PROJETO)
    )

    return dados, dotacoes


# ============================================================
# 4. FILTROS DE MUNICÍPIO E PERÍODO
# ============================================================

def aplicar_filtros(
    dados,
    municipio=None,
    data_inicio=None,
    data_fim=None
):
    """
    Filtra itens por código do município e data da licitação.
    O intervalo de datas inclui data_inicio e data_fim.
    """

    resultado = dados.copy()

    if municipio is not None:
        municipio = str(municipio).strip()

        resultado = resultado[
            resultado["codigo_municipio"]
            .astype("string") == municipio
        ]

    resultado = filtrar_por_periodo(
        resultado,
        "data_licitacao",
        data_inicio,
        data_fim
    )

    return resultado


# ============================================================
# 5. ANÁLISE POR PORTE
# ============================================================

def analisar_por_porte(dados):
    """
    Retorna valor financeiro, quantidade de itens e participação
    para cada classificação de empresa.
    """

    resultado = (
        dados
        .groupby(
            "tipo_empresa",
            dropna=False
        )
        .agg(
            valor_total=("valor_vencedor", "sum"),
            quantidade_itens=("valor_vencedor", "size"),
            quantidade_licitacoes=(
                "numero_licitacao",
                "nunique"
            ),
        )
        .reset_index()
    )

    total_financeiro = resultado["valor_total"].sum()
    total_itens = resultado["quantidade_itens"].sum()

    resultado["percentual_financeiro"] = (
        resultado["valor_total"].apply(
            lambda valor: percentual(
                valor,
                total_financeiro
            )
        )
    )

    resultado["percentual_itens"] = (
        resultado["quantidade_itens"].apply(
            lambda quantidade: percentual(
                quantidade,
                total_itens
            )
        )
    )

    return (
        resultado
        .sort_values(
            "valor_total",
            ascending=False
        )
        .reset_index(drop=True)
    )


# ============================================================
# 6. ANÁLISE DE ORIGEM GEOGRÁFICA DAS EMPRESAS
# ============================================================

def analisar_origem(dados):
    """
    Agrupa por município e UF da empresa vencedora.
    """

    resultado = (
        dados
        .groupby(
            ["municipio", "uf"],
            dropna=False
        )
        .agg(
            valor_total=("valor_vencedor", "sum"),
            quantidade_itens=("valor_vencedor", "size"),
            quantidade_empresas=(
                "cnpj_vencedor",
                "nunique"
            ),
        )
        .reset_index()
    )

    total = resultado["valor_total"].sum()

    resultado["percentual_financeiro"] = (
        resultado["valor_total"].apply(
            lambda valor: percentual(
                valor,
                total
            )
        )
    )

    return (
        resultado
        .sort_values(
            "valor_total",
            ascending=False
        )
        .reset_index(drop=True)
    )


def analisar_origem_por_porte(dados):
    """
    Cruza origem geográfica da empresa com classificação de porte.
    """

    resultado = (
        dados
        .groupby(
            ["municipio", "uf", "tipo_empresa"],
            dropna=False
        )
        .agg(
            valor_total=("valor_vencedor", "sum"),
            quantidade_itens=("valor_vencedor", "size"),
            quantidade_empresas=(
                "cnpj_vencedor",
                "nunique"
            ),
        )
        .reset_index()
    )

    resultado["total_origem"] = (
        resultado
        .groupby(
            ["municipio", "uf"]
        )["valor_total"]
        .transform("sum")
    )

    resultado["percentual_dentro_origem"] = (
        resultado.apply(
            lambda linha: percentual(
                linha["valor_total"],
                linha["total_origem"]
            ),
            axis=1
        )
    )

    return (
        resultado
        .sort_values(
            ["municipio", "uf", "valor_total"],
            ascending=[True, True, False]
        )
        .reset_index(drop=True)
    )


# ============================================================
# 7. ANÁLISES POR MUNICÍPIO, MÊS E ANO
# ============================================================

def analisar_por_municipio(dados):

    resultado = (
        dados
        .groupby(
            "codigo_municipio",
            dropna=False
        )
        .agg(
            valor_total=("valor_vencedor", "sum"),
            quantidade_itens=("valor_vencedor", "size"),
            quantidade_licitacoes=(
                "numero_licitacao",
                "nunique"
            ),
        )
        .reset_index()
    )

    total = resultado["valor_total"].sum()

    resultado["percentual_financeiro"] = (
        resultado["valor_total"].apply(
            lambda valor: percentual(
                valor,
                total
            )
        )
    )

    return (
        resultado
        .sort_values(
            "valor_total",
            ascending=False
        )
        .reset_index(drop=True)
    )


def analisar_mensal(dados):

    resultado = (
        dados
        .dropna(subset=["mes"])
        .groupby(
            "mes",
            dropna=False
        )
        .agg(
            valor_total=("valor_vencedor", "sum"),
            quantidade_itens=("valor_vencedor", "size"),
            quantidade_licitacoes=(
                "numero_licitacao",
                "nunique"
            ),
        )
        .reset_index()
        .sort_values("mes")
        .reset_index(drop=True)
    )

    total = resultado["valor_total"].sum()

    resultado["percentual_financeiro"] = (
        resultado["valor_total"].apply(
            lambda valor: percentual(
                valor,
                total
            )
        )
    )

    return resultado


def analisar_anual(dados):

    resultado = (
        dados
        .dropna(subset=["ano"])
        .groupby(
            "ano",
            dropna=False
        )
        .agg(
            valor_total=("valor_vencedor", "sum"),
            quantidade_itens=("valor_vencedor", "size"),
            quantidade_licitacoes=(
                "numero_licitacao",
                "nunique"
            ),
        )
        .reset_index()
        .sort_values("ano")
        .reset_index(drop=True)
    )

    total = resultado["valor_total"].sum()

    resultado["percentual_financeiro"] = (
        resultado["valor_total"].apply(
            lambda valor: percentual(
                valor,
                total
            )
        )
    )

    return resultado


def analisar_mpe_anual(dados):
    """
    Mede a participação MPE por ano tanto em valor financeiro
    quanto em quantidade de itens.
    """

    base = dados[
        dados["tipo_empresa"].eq("MPE")
    ].copy()

    mpe = (
        base
        .dropna(subset=["ano"])
        .groupby("ano")
        .agg(
            valor_mpe=("valor_vencedor", "sum"),
            itens_mpe=("valor_vencedor", "size"),
        )
    )

    total = (
        dados
        .dropna(subset=["ano"])
        .groupby("ano")
        .agg(
            valor_total=("valor_vencedor", "sum"),
            itens_total=("valor_vencedor", "size"),
        )
    )

    resultado = (
        total
        .join(mpe, how="left")
        .fillna(0)
        .reset_index()
    )

    resultado["percentual_financeiro_mpe"] = (
        resultado.apply(
            lambda linha: percentual(
                linha["valor_mpe"],
                linha["valor_total"]
            ),
            axis=1
        )
    )

    resultado["percentual_itens_mpe"] = (
        resultado.apply(
            lambda linha: percentual(
                linha["itens_mpe"],
                linha["itens_total"]
            ),
            axis=1
        )
    )

    resultado["variacao_pp_financeiro"] = (
        resultado[
            "percentual_financeiro_mpe"
        ].diff()
    )

    resultado["variacao_pp_itens"] = (
        resultado[
            "percentual_itens_mpe"
        ].diff()
    )

    return (
        resultado
        .sort_values("ano")
        .reset_index(drop=True)
    )


# ============================================================
# 8. ANÁLISE DE NATUREZA DA DESPESA
# ============================================================

def analisar_naturezas(
    dados_filtrados,
    dotacoes
):
    """
    Restringe dotações às licitações presentes no recorte filtrado
    de itens, depois agrupa pelos elementos definidos no projeto.

    Atenção: o valor retornado é valor_dotacao, não valor empenhado.
    """

    if dados_filtrados.empty:
        return pd.DataFrame(
            columns=[
                "codigo_natureza",
                "descricao_natureza",
                "valor_total",
                "percentual_total",
            ]
        )

    # Pares município + licitação do recorte selecionado.
    licitacoes_selecionadas = (
        dados_filtrados[
            [
                "codigo_municipio",
                "numero_licitacao"
            ]
        ]
        .drop_duplicates()
    )

    dotacoes_filtradas = dotacoes.merge(
        licitacoes_selecionadas,
        on=[
            "codigo_municipio",
            "numero_licitacao"
        ],
        how="inner"
    )

    # Mantém apenas naturezas definidas para este projeto.
    dotacoes_projeto = (
        dotacoes_filtradas[
            dotacoes_filtradas[
                "elemento_normalizado"
            ].isin(
                NATUREZAS_PROJETO.keys()
            )
        ]
        .copy()
    )

    resultado = (
        dotacoes_projeto
        .groupby(
            [
                "elemento_normalizado",
                "descricao_natureza"
            ],
            dropna=False
        )
        .agg(
            valor_total=("valor_dotacao", "sum"),
            quantidade_dotacoes=(
                "valor_dotacao",
                "size"
            ),
            quantidade_licitacoes=(
                "numero_licitacao",
                "nunique"
            ),
        )
        .reset_index()
        .rename(
            columns={
                "elemento_normalizado":
                    "codigo_natureza"
            }
        )
        .sort_values(
            "valor_total",
            ascending=False
        )
        .reset_index(drop=True)
    )

    total_naturezas = (
        resultado["valor_total"].sum()
    )

    resultado["percentual_total"] = (
        resultado["valor_total"].apply(
            lambda valor: percentual(
                valor,
                total_naturezas
            )
        )
    )

    return resultado


# ============================================================
# 9. DIAGNÓSTICO DO RECORTE
# ============================================================

def gerar_diagnostico(
    dados,
    dados_filtrados,
    dotacoes
):
    """
    Registra quantos registros entraram no recorte e possíveis
    problemas de qualidade dos dados.
    """

    return pd.DataFrame(
        [
            {
                "indicador":
                    "itens na tabela original",
                "valor":
                    len(dados),
            },
            {
                "indicador":
                    "itens após filtros",
                "valor":
                    len(dados_filtrados),
            },
            {
                "indicador":
                    "itens sem valor_vencedor",
                "valor":
                    dados_filtrados[
                        "valor_vencedor"
                    ].isna().sum(),
            },
            {
                "indicador":
                    "itens sem data_licitacao",
                "valor":
                    dados_filtrados[
                        "data_licitacao"
                    ].isna().sum(),
            },
            {
                "indicador":
                    "itens sem classificação de empresa",
                "valor":
                    dados_filtrados[
                        "tipo_empresa"
                    ]
                    .eq("NÃO INFORMADO")
                    .sum(),
            },
            {
                "indicador":
                    "dotações na tabela original",
                "valor":
                    len(dotacoes),
            },
        ]
    )


# ============================================================
# 10. ANÁLISE DE MPE, ME E EPP
# ============================================================

def analisar_me_epp(
    df,
    municipio_codigo,
    ano_inicio
):
    """
    Calcula os indicadores financeiros de MPE, ME, EPP
    e demais empresas para um município e ano específicos.

    Retorna:
        - valor_total
        - valor_mpe
        - valor_me
        - valor_epp
        - valor_outros
        - percentuais de participação
    """

    # Faz uma cópia para não alterar o DataFrame original.
    dados = df.copy()

    # Colunas necessárias para a análise.
    colunas_necessarias = [
        "codigo_municipio",
        "data_licitacao",
        "valor_vencedor",
        "classificacao_mpe",
    ]

    # Verifica se todas as colunas existem.
    exigir_colunas(
        dados,
        colunas_necessarias,
        "dados para análise de MPE"
    )

    # Normaliza o código do município.
    dados["codigo_municipio"] = (
        dados["codigo_municipio"]
        .astype(str)
        .str.strip()
    )

    # Converte a data da licitação.
    dados["data_licitacao"] = pd.to_datetime(
        dados["data_licitacao"],
        errors="coerce"
    )

    # Converte o valor vencedor para número.
    dados["valor_vencedor"] = pd.to_numeric(
        dados["valor_vencedor"],
        errors="coerce"
    ).fillna(0)

    # Seleciona somente o município e o ano solicitados.
    dados = dados[
        (
            dados["codigo_municipio"]
            == str(municipio_codigo)
        )
        &
        (
            dados["data_licitacao"].dt.year
            == int(ano_inicio)
        )
    ].copy()

    # Se não houver registros, devolve valores zerados.
    if dados.empty:
        return {
            "valor_total": 0.0,
            "valor_mpe": 0.0,
            "valor_me": 0.0,
            "valor_epp": 0.0,
            "valor_outros": 0.0,
            "percentual_valor_mpe": 0.0,
            "percentual_valor_me": 0.0,
            "percentual_valor_epp": 0.0,
            "percentual_valor_demais": 0.0,
        }

    # Normaliza a classificação MPE.
    dados["classificacao_mpe"] = (
        normalizar_classificacao(
            dados["classificacao_mpe"]
        )
    )

    # Valor total do município no ano selecionado.
    valor_total = (
        dados["valor_vencedor"].sum()
    )

    # Valor destinado às MPEs.
    valor_mpe = (
        dados.loc[
            dados["classificacao_mpe"] == "MPE",
            "valor_vencedor"
        ].sum()
    )

    # Valor das demais empresas.
    valor_outros = (
        valor_total - valor_mpe
    )

    # Inicialmente ME e EPP ficam zerados.
    valor_me = 0.0
    valor_epp = 0.0

    # Se existir a coluna porte_empresa,
    # calcula ME e EPP.
    if "porte_empresa" in dados.columns:

        dados["porte_empresa"] = (
            dados["porte_empresa"]
            .astype(str)
            .str.strip()
            .str.upper()
        )

        valor_me = (
            dados.loc[
                dados["porte_empresa"].isin(
                    [
                        "ME",
                        "MICROEMPRESA"
                    ]
                ),
                "valor_vencedor"
            ].sum()
        )

        valor_epp = (
            dados.loc[
                dados["porte_empresa"].isin(
                    [
                        "EPP",
                        "EMPRESA DE PEQUENO PORTE"
                    ]
                ),
                "valor_vencedor"
            ].sum()
        )

    # Calcula os percentuais em relação ao valor total.
    if valor_total > 0:

        percentual_valor_mpe = (
            valor_mpe / valor_total
        ) * 100

        percentual_valor_me = (
            valor_me / valor_total
        ) * 100

        percentual_valor_epp = (
            valor_epp / valor_total
        ) * 100

        percentual_valor_demais = (
            valor_outros / valor_total
        ) * 100

    else:

        percentual_valor_mpe = 0.0
        percentual_valor_me = 0.0
        percentual_valor_epp = 0.0
        percentual_valor_demais = 0.0

    return {
        "valor_total": float(valor_total),
        "valor_mpe": float(valor_mpe),
        "valor_me": float(valor_me),
        "valor_epp": float(valor_epp),
        "valor_outros": float(valor_outros),
        "percentual_valor_mpe":
            float(percentual_valor_mpe),
        "percentual_valor_me":
            float(percentual_valor_me),
        "percentual_valor_epp":
            float(percentual_valor_epp),
        "percentual_valor_demais":
            float(percentual_valor_demais),
    }


# ============================================================
# 11. FUNÇÃO PRINCIPAL
# ============================================================

def executar_analises(
    municipio="010",
    data_inicio="2025",
    data_fim="2025"
):
    """
    Executa as análises e devolve um dicionário de DataFrames.

    Exemplos:
        resultados = executar_analises()

        resultados = executar_analises(
            municipio="3550308",
            data_inicio="2024-01-01",
            data_fim="2024-12-31"
        )
    """

    itens = get_itens_licitacao()
    dotacoes = get_dotacoes()
    empresas = get_empresas()

    dados, dotacoes_preparadas = preparar_dados(
        itens,
        dotacoes,
        empresas
    )

    dados_filtrados = aplicar_filtros(
        dados,
        municipio=municipio,
        data_inicio=data_inicio,
        data_fim=data_fim
    )

    resultados = {
        "porte": analisar_por_porte(
            dados_filtrados
        ),

        "origem": analisar_origem(
            dados_filtrados
        ),

        "origem_por_porte":
            analisar_origem_por_porte(
                dados_filtrados
            ),

        "municipio":
            analisar_por_municipio(
                dados_filtrados
            ),

        "mensal":
            analisar_mensal(
                dados_filtrados
            ),

        "anual":
            analisar_anual(
                dados_filtrados
            ),

        "mpe_anual":
            analisar_mpe_anual(
                dados_filtrados
            ),

        "natureza":
            analisar_naturezas(
                dados_filtrados,
                dotacoes_preparadas
            ),

        "diagnostico":
            gerar_diagnostico(
                dados,
                dados_filtrados,
                dotacoes_preparadas
            ),
    }

    return resultados


# ============================================================
# 12. EXECUTAR
# ============================================================

# if __name__ == "__main__":
#     resultados = executar_analises()

#     # Exemplo: imprimir resultados no terminal.
#     for nome, tabela in resultados.items():
#         print(f"\n===== {nome.upper()} =====")
#         print(tabela.to_string(index=False))

#     # Os DataFrames podem ser usados diretamente
#     # pela parte dos gráficos:
#     grafico_porte = resultados["porte"]
#     grafico_origem = resultados["origem"]
#     grafico_origem_porte = resultados["origem_por_porte"]
#     grafico_municipio = resultados["municipio"]
#     grafico_mensal = resultados["mensal"]
#     grafico_anual = resultados["anual"]
#     grafico_mpe = resultados["mpe_anual"]
#     grafico_natureza = resultados["natureza"]
#     diagnostico = resultados["diagnostico"]

dados = get_db()
print(dados)