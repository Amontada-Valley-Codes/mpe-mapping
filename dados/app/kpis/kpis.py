import pandas as pd
from scipy import stats

from dados.app.analise.analise import analisar_me_epp


def share_financeiro_e_empresas_mpe(
    df,
    municipio_codigo=None,
    ano_inicio=None,
    ano_fim=None
):
    """
    Calcula:
    - Share Financeiro MPE
    - Share de Empresas MPE (empresas únicas)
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
    Calcula o percentual de itens de licitação vencidos por MPEs.
    """

    df_temp = df.copy()

    if municipio_codigo is not None:
        df_temp["codigo_municipio"] = df_temp["codigo_municipio"].astype(str)
        df_temp = df_temp[df_temp["codigo_municipio"] == str(municipio_codigo)]

    df_temp["data_licitacao"] = pd.to_datetime(df_temp["data_licitacao"], errors="coerce")

    if ano_inicio is not None:
        ano_inicio = int(ano_inicio)
        if ano_fim is None:
            df_temp = df_temp[df_temp["data_licitacao"].dt.year == ano_inicio]
        else:
            ano_fim = int(ano_fim)
            df_temp = df_temp[
                (df_temp["data_licitacao"].dt.year >= ano_inicio)
                & (df_temp["data_licitacao"].dt.year <= ano_fim)
            ]

    if df_temp.empty:
        return 0

    df_temp["porte"] = df_temp["porte"].fillna("").astype(str).str.strip().str.upper()

    total_itens = len(df_temp)

    itens_mpe = df_temp[df_temp["porte"].str.contains("MICROEMPRESA|PEQUENO PORTE", na=False, regex=True)]

    quantidade_itens_mpe = len(itens_mpe)

    if total_itens == 0:
        return 0

    return quantidade_itens_mpe / total_itens * 100


def share_contratos_mpe(
    df,
    municipio_codigo=None,
    ano_inicio=None,
    ano_fim=None
):
    """
    Calcula o percentual de contratos vencidos por MPEs.
    """

    df_temp = df.copy()

    if municipio_codigo is not None:
        df_temp["codigo_municipio"] = df_temp["codigo_municipio"].astype(str)
        df_temp = df_temp[df_temp["codigo_municipio"] == str(municipio_codigo)]

    df_temp["data_licitacao"] = pd.to_datetime(df_temp["data_licitacao"], errors="coerce")

    if ano_inicio is not None:
        ano_inicio = int(ano_inicio)
        if ano_fim is None:
            df_temp = df_temp[df_temp["data_licitacao"].dt.year == ano_inicio]
        else:
            ano_fim = int(ano_fim)
            df_temp = df_temp[
                (df_temp["data_licitacao"].dt.year >= ano_inicio)
                & (df_temp["data_licitacao"].dt.year <= ano_fim)
            ]

    if df_temp.empty or "id_contrato" not in df_temp.columns:
        return 0

    df_temp["porte"] = df_temp["porte"].fillna("").astype(str).str.strip().str.upper()

    # Agrupar por contrato e verificar se foi vencido por MPE
    contratos = df_temp.groupby("id_contrato")["porte"].apply(
        lambda x: any(x.str.contains("MICROEMPRESA|PEQUENO PORTE", regex=True))
    )

    total_contratos = len(contratos)
    contratos_mpe = contratos.sum()

    if total_contratos == 0:
        return 0

    return contratos_mpe / total_contratos * 100


def share_por_ano(df, municipio_codigo=None):
    """
    Calcula as KPIs ano a ano:
    - Share Financeiro
    - Share de Empresas
    - Share de Itens
    - Share de Contratos
    """

    df_temp = df.copy()
    df_temp["data_licitacao"] = pd.to_datetime(df_temp["data_licitacao"], errors="coerce")

    anos = df_temp["data_licitacao"].dt.year.dropna().unique()
    anos = sorted(int(ano) for ano in anos)

    resultado = {}

    for ano in anos:
        shares = share_financeiro_e_empresas_mpe(df, municipio_codigo, ano)
        share_itens = share_itens_mpe(df, municipio_codigo, ano)
        share_contratos = share_contratos_mpe(df, municipio_codigo, ano)

        resultado[ano] = {
            "share_financeiro_mpe": shares["share_financeiro_mpe"],
            "share_empresas_mpe": shares["share_empresas_mpe"],
            "share_itens_mpe": share_itens,
            "share_contratos_mpe": share_contratos,
        }

    return resultado


def variacao_percentual(valor_anterior, valor_atual):
    """
    Calcula a variação percentual relativa (%).
    """
    if valor_anterior == 0:
        return None
    return ((valor_atual - valor_anterior) / valor_anterior) * 100


def variacao_pp(valor_anterior, valor_atual):
    """
    Calcula a variação em pontos percentuais (p.p.).
    """
    return valor_atual - valor_anterior


def crescimento_mpe(df, municipio_codigo=None):
    """
    Calcula o crescimento ano a ano (%, p.p.) para todos os shares.
    """

    dados = share_por_ano(df, municipio_codigo)
    anos = sorted(dados.keys())

    crescimento = {}

    for i in range(1, len(anos)):
        ano_anterior = anos[i - 1]
        ano_atual = anos[i]

        anterior = dados[ano_anterior]
        atual = dados[ano_atual]

        crescimento[ano_atual] = {
            "crescimento_share_financeiro_%": variacao_percentual(anterior["share_financeiro_mpe"], atual["share_financeiro_mpe"]),
            "crescimento_share_financeiro_pp": variacao_pp(anterior["share_financeiro_mpe"], atual["share_financeiro_mpe"]),

            "crescimento_share_empresas_%": variacao_percentual(anterior["share_empresas_mpe"], atual["share_empresas_mpe"]),
            "crescimento_share_empresas_pp": variacao_pp(anterior["share_empresas_mpe"], atual["share_empresas_mpe"]),

            "crescimento_share_itens_%": variacao_percentual(anterior["share_itens_mpe"], atual["share_itens_mpe"]),
            "crescimento_share_itens_pp": variacao_pp(anterior["share_itens_mpe"], atual["share_itens_mpe"]),

            "crescimento_share_contratos_%": variacao_percentual(anterior["share_contratos_mpe"], atual["share_contratos_mpe"]),
            "crescimento_share_contratos_pp": variacao_pp(anterior["share_contratos_mpe"], atual["share_contratos_mpe"]),
        }

    return crescimento
