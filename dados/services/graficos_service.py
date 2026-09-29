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
    # para os nomes utilizados pela análise
    df = df.rename(
        columns={
            "codigo_municipio": "municipio_codigo",
            "porte_empresa": "porte",
        }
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