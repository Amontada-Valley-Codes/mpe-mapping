import pandas as pd

from fastapi import HTTPException

from database.get_db import get_itens_com_empresa
from analise.analise import analisar_me_epp


def obter_kpis(
    municipio_codigo: str,
    ano: int,
):
    """
    Obtém os KPIs de MPE para um município e ano.

    A análise utiliza os dados de itens de licitação
    junto com as empresas vencedoras.
    """

    # Busca os itens junto com os dados das empresas
    try:
        df = get_itens_com_empresa()
    except Exception:
        raise HTTPException(
            status_code=500,
            detail="Erro ao consultar o banco de dados.",
        )

    # Adapta os nomes das colunas do banco
    # para os nomes utilizados pela análise
    df = df.rename(
        columns={
            "codigo_municipio": "municipio_codigo",
            "porte_empresa": "porte",
        }
    )

    # Verifica se o município existe nos dados
    municipios = df["municipio_codigo"].astype(str)

    if str(municipio_codigo) not in municipios.values:
        raise HTTPException(
            status_code=404,
            detail="Município não encontrado.",
        )

    # Converte a data para identificar o ano dos registros
    df["data_licitacao"] = pd.to_datetime(
        df["data_licitacao"],
        errors="coerce",
    )

    # Verifica se existem registros para o município e ano
    registros_ano = df[
        (df["municipio_codigo"].astype(str) == str(municipio_codigo))
        & (df["data_licitacao"].dt.year == ano)
    ]

    if registros_ano.empty:
        raise HTTPException(
            status_code=404,
            detail="Não existem dados para o município e ano informados.",
        )

    # Executa a análise para o município e ano informados
    analise = analisar_me_epp(
        df,
        municipio_codigo=municipio_codigo,
        ano_inicio=ano,
    )

    return {
        "municipio_codigo": municipio_codigo,
        "ano": ano,
        "valor_total_empenhado": analise["valor_total"],
        "participacao_mpe": analise["percentual_valor_me_epp"],
        "participacao_me": analise["percentual_valor_me"],
        "participacao_epp": analise["percentual_valor_epp"],
        "participacao_outros": analise["percentual_valor_demais"],
    }