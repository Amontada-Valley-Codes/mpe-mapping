import requests


BASE_URL_TCE = "https://api-dados-abertos.tce.ce.gov.br/sim"

TIMEOUT = 30


def _fazer_requisicao_tce(endpoint, params):
    """
    Executa uma requisição GET na API do TCE-CE.
    """

    url = f"{BASE_URL_TCE}/{endpoint}"

    resposta = requests.get(
        url,
        params=params,
        timeout=TIMEOUT,
        headers={
            "Accept": "application/json",
            "User-Agent": "ingestao-mpe/1.0",
        },
    )

    resposta.raise_for_status()

    return resposta.json()


def buscar_itens_tce(
    codigo_municipio,
    data_inicio,
    data_fim,
    quantidade=1000,
):
    """
    Busca os itens das licitações no TCE.
    """

    params = {
        "codigo_municipio": codigo_municipio,
        "data_inicio": data_inicio,
        "data_fim": data_fim,
        "$format": "json",
        "$count": quantidade,
        "$start_index": 0,
    }

    dados = _fazer_requisicao_tce(
        "itens_compoem_bens_servicos",
        params,
    )

    return dados.get("elements", [])


def buscar_dotacoes_tce(
    codigo_municipio,
    data_inicio,
    data_fim,
    quantidade=1000,
):
    """
    Busca as dotações/naturezas de despesa das
    contratações no TCE.
    """

    params = {
        "codigo_municipio": codigo_municipio,
        "data_inicio": data_inicio,
        "data_fim": data_fim,
        "$format": "json",
        "$count": quantidade,
        "$start_index": 0,
    }

    dados = _fazer_requisicao_tce(
        "dotacoes_utilizadas_contratacoes",
        params,
    )

    return dados.get("elements", [])


def buscar_licitantes_tce(
    codigo_municipio,
    data_inicio,
    data_fim,
    quantidade=1000,
):
    """
    Busca os licitantes/fornecedores no TCE.
    """

    params = {
        "codigo_municipio": codigo_municipio,
        "data_inicio": data_inicio,
        "data_fim": data_fim,
        "$format": "json",
        "$count": quantidade,
        "$start_index": 0,
    }

    dados = _fazer_requisicao_tce(
        "licitantes_fornecedores_bens_servicos",
        params,
    )

    return dados.get("elements", [])