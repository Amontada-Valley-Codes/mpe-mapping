import pandas as pd

from fastapi import HTTPException

from database.get_db import get_itens_com_empresa
from analise.analise import analisar_me_epp


def obter_grafico_porte(
    municipio_codigo: str,
    ano: int,
):
    """
    Obtém a distribuição das empresas por porte
    para um município e ano.
    """

    # Busca os itens junto com os dados das empresas
    df = get_itens_com_empresa()

    # Adapta os nomes das colunas do banco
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
        errors="coerce"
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
        "dados": [
            {
                "categoria": "ME",
                "quantidade": analise["micro_empresas"],
                "percentual": analise["percentual_me"],
            },
            {
                "categoria": "EPP",
                "quantidade": analise["pequenas_empresas"],
                "percentual": analise["percentual_epp"],
            },
            {
                "categoria": "Outros",
                "quantidade": analise["demais_empresas"],
                "percentual": (
                    analise["demais_empresas"]
                    / analise["total_empresas"] * 100
                    if analise["total_empresas"] > 0
                    else 0
                ),
            },
        ],
    }