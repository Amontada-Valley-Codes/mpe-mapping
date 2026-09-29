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

        # A fonte oficial de valor_total_empenhado
        # ainda não está definida no modelo atual.
        "valor_total_empenhado": None,

        "participacao_mpe": analise["percentual_valor_me_epp"],
        "participacao_me": analise["percentual_valor_me"],
        "participacao_epp": analise["percentual_valor_epp"],
        "participacao_outros": analise["percentual_valor_demais"],
    }