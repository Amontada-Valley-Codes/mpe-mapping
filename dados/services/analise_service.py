from analise.analise import analisar_me_epp
from database.get_db import get_itens_com_empresa


def obter_analise(municipio_codigo: str, ano: int):
    # Busca os itens de licitação junto com os dados das empresas
    df = get_itens_com_empresa()

    # Adapta os nomes das colunas do banco
    # para os nomes esperados pela função de análise
    df = df.rename(
        columns={
            "codigo_municipio": "municipio_codigo",
            "porte_empresa": "porte",
        }
    )

    # Executa a análise utilizando o município e o ano informados
    resultado = analisar_me_epp(
        df,
        municipio_codigo=municipio_codigo,
        ano_inicio=ano,
    )

    # Adiciona os filtros utilizados na consulta
    # para fazer parte da resposta da API
    resultado["municipio_codigo"] = municipio_codigo
    resultado["ano"] = ano

    return resultado