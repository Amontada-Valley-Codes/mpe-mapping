import pandas as pd
from scipy import stats

from dados.analise.analise import analisar_me_epp


def share_financeiro_e_empresas_mpe(
    df,
    municipio_codigo=None,
    ano_inicio=None,
    ano_fim=None
):
    """
    Calcula:
    - Share Financeiro MPE
    - Share de Empresas MPE
    """

    resultado = analisar_me_epp(
        df,
        municipio_codigo,
        ano_inicio,
        ano_fim
    )

    return {
        "share_financeiro_mpe": resultado["percentual_valor_me_epp"],
        "share_empresas_mpe": resultado["percentual_me_epp"],
    }


def share_itens_mpe(
    df,
    municipio_codigo=None,
    ano_inicio=None,
    ano_fim=None
):
    """
    Calcula o percentual de itens de licitação
    vencidos por MPEs.
    """

    df_temp = df.copy()

    if municipio_codigo is not None:
        df_temp["codigo_municipio"] = (
            df_temp["codigo_municipio"].astype(str)
        )

        df_temp = df_temp[
            df_temp["codigo_municipio"]
            == str(municipio_codigo)
        ]

    df_temp["data_licitacao"] = pd.to_datetime(
        df_temp["data_licitacao"],
        errors="coerce"
    )

    if ano_inicio is not None:
        ano_inicio = int(ano_inicio)

        if ano_fim is None:
            df_temp = df_temp[
                df_temp["data_licitacao"].dt.year == ano_inicio
            ]
        else:
            ano_fim = int(ano_fim)

            df_temp = df_temp[
                (df_temp["data_licitacao"].dt.year >= ano_inicio)
                & (df_temp["data_licitacao"].dt.year <= ano_fim)
            ]

    if df_temp.empty:
        return 0

    df_temp["porte"] = (
        df_temp["porte"]
        .fillna("")
        .astype(str)
        .str.strip()
        .str.upper()
    )

    total_itens = len(df_temp)

    itens_mpe = df_temp[
        df_temp["porte"].str.contains(
            "MICROEMPRESA|PEQUENO PORTE",
            na=False,
            regex=True
        )
    ]

    quantidade_itens_mpe = len(itens_mpe)

    if total_itens == 0:
        return 0

    return quantidade_itens_mpe / total_itens * 100


def share_por_ano(df, municipio_codigo=None):
    """
    Calcula as KPIs ano a ano.
    """

    df_temp = df.copy()

    df_temp["data_licitacao"] = pd.to_datetime(
        df_temp["data_licitacao"],
        errors="coerce"
    )

    anos = (
        df_temp["data_licitacao"]
        .dt.year
        .dropna()
        .unique()
    )

    anos = sorted(int(ano) for ano in anos)

    resultado = {}

    for ano in anos:

        shares = share_financeiro_e_empresas_mpe(
            df,
            municipio_codigo,
            ano
        )

        share_itens = share_itens_mpe(
            df,
            municipio_codigo,
            ano
        )

        resultado[ano] = {
            "share_financeiro_mpe":
                shares["share_financeiro_mpe"],

            "share_empresas_mpe":
                shares["share_empresas_mpe"],

            "share_itens_mpe":
                share_itens,
        }

    return resultado


def variacao_percentual(
    valor_anterior,
    valor_atual
):
    """
    Calcula a variação percentual.
    """

    if valor_anterior == 0:
        return None

    return (
        (valor_atual - valor_anterior)
        / valor_anterior
    ) * 100


def crescimento_mpe(
    df,
    municipio_codigo=None
):
    """
    Calcula o crescimento ano a ano.
    """

    dados = share_por_ano(
        df,
        municipio_codigo
    )

    anos = sorted(dados.keys())

    crescimento = {}

    for i in range(1, len(anos)):

        ano_anterior = anos[i - 1]
        ano_atual = anos[i]

        anterior = dados[ano_anterior]
        atual = dados[ano_atual]

        crescimento[ano_atual] = {

            "crescimento_share_financeiro":
                variacao_percentual(
                    anterior["share_financeiro_mpe"],
                    atual["share_financeiro_mpe"]
                ),

            "crescimento_share_empresas":
                variacao_percentual(
                    anterior["share_empresas_mpe"],
                    atual["share_empresas_mpe"]
                ),

            "crescimento_share_itens":
                variacao_percentual(
                    anterior["share_itens_mpe"],
                    atual["share_itens_mpe"]
                ),
        }

    return crescimento


def teste_t_welch_mpe(
    df,
    municipio_codigo=None,
    ano_inicio=None,
    ano_fim=None,
    alpha=0.05
):
    """
    Teste t de Welch comparando o valor vencido
    entre MPEs e não-MPEs.
    """

    df_filtrado = df.copy()

    if municipio_codigo is not None:
        df_filtrado["codigo_municipio"] = (
            df_filtrado["codigo_municipio"].astype(str)
        )

        df_filtrado = df_filtrado[
            df_filtrado["codigo_municipio"]
            == str(municipio_codigo)
        ]

    df_filtrado["data_licitacao"] = pd.to_datetime(
        df_filtrado["data_licitacao"],
        errors="coerce"
    )

    if ano_inicio is not None:

        ano_inicio = int(ano_inicio)

        if ano_fim is None:
            df_filtrado = df_filtrado[
                df_filtrado["data_licitacao"].dt.year
                == ano_inicio
            ]

        else:
            ano_fim = int(ano_fim)

            df_filtrado = df_filtrado[
                (df_filtrado["data_licitacao"].dt.year >= ano_inicio)
                & (df_filtrado["data_licitacao"].dt.year <= ano_fim)
            ]

    df_filtrado["valor_vencedor"] = pd.to_numeric(
        df_filtrado["valor_vencedor"],
        errors="coerce"
    ).fillna(0)

    df_filtrado["porte"] = (
        df_filtrado["porte"]
        .fillna("")
        .astype(str)
        .str.strip()
        .str.upper()
    )

    e_mpe = df_filtrado["porte"].str.contains(
        "MICROEMPRESA|PEQUENO PORTE",
        na=False,
        regex=True
    )

    grupo_mpe = df_filtrado[
        e_mpe
    ]["valor_vencedor"]

    grupo_nao_mpe = df_filtrado[
        ~e_mpe
    ]["valor_vencedor"]

    if len(grupo_mpe) < 2 or len(grupo_nao_mpe) < 2:
        return {
            "estatistica_t": None,
            "p_valor": None,
            "diferenca_significativa": None,
            "observacao": (
                "Dados insuficientes para o teste."
            ),
        }

    estatistica_t, p_valor = stats.ttest_ind(
        grupo_mpe,
        grupo_nao_mpe,
        equal_var=False
    )

    return {
        "estatistica_t": estatistica_t,
        "p_valor": p_valor,
        "diferenca_significativa": bool(
            p_valor < alpha
        ),
        "media_mpe": grupo_mpe.mean(),
        "media_nao_mpe": grupo_nao_mpe.mean(),
    }

# from dados.database.get_db import get_db

# db = get_db()

# for nome, df in db.items():
#     print("\n==============================")
#     print(nome)
#     print("==============================")
#     print(df.columns.tolist())
#     print(df.head(2))

def valor_mpe_por_ano(df, municipio_codigo=None):

    df_temp = df.copy()

    if municipio_codigo is not None:
        df_temp = df_temp[
            df_temp["codigo_municipio"].astype(str)
            == str(municipio_codigo)
        ]

    df_temp["data_licitacao"] = pd.to_datetime(
        df_temp["data_licitacao"],
        errors="coerce"
    )

    df_temp["porte"] = (
        df_temp["porte"]
        .fillna("")
        .astype(str)
        .str.upper()
    )

    df_temp["valor_vencedor"] = pd.to_numeric(
        df_temp["valor_vencedor"],
        errors="coerce"
    ).fillna(0)

    e_mpe = df_temp["porte"].str.contains(
        "MICROEMPRESA|PEQUENO PORTE",
        regex=True,
        na=False
    )

    resultado = (
        df_temp[e_mpe]
        .groupby(df_temp["data_licitacao"].dt.year)
        ["valor_vencedor"]
        .sum()
        .to_dict()
    )

    return resultado

# from dados.database.get_db import get_db

# db = get_db()

# for nome, df in db.items():
#     print("\n==============================")
#     print(nome)
#     print("==============================")
#     print(df.columns.tolist())
#     print(df.head(2))