import requests


BASE_URL_OPENCNPJ = "https://api.opencnpj.org"

TIMEOUT = (10, 30)


def buscar_empresa_opencnpj(cnpj):
    """
    Consulta os dados de uma empresa no OpenCNPJ.

    Parâmetros:
        cnpj: CNPJ da empresa.

    Retorna:
        dict com os dados retornados pela API.

    Em caso de CNPJ não encontrado:
        retorna None.
    """

    url = f"{BASE_URL_OPENCNPJ}/{cnpj}"

    try:
        resposta = requests.get(
            url,
            timeout=TIMEOUT,
            headers={
                "Accept": "application/json",
                "User-Agent": "ingestao-mpe/1.0",
            },
        )

        if resposta.status_code == 404:
            return None

        resposta.raise_for_status()

        return resposta.json()

    except requests.exceptions.Timeout:
        print(
            f"Timeout ao consultar CNPJ {cnpj} no OpenCNPJ."
        )
        return None

    except requests.exceptions.RequestException as erro:
        print(
            f"Erro ao consultar CNPJ {cnpj}: {erro}"
        )
        return None