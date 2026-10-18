from datetime import datetime
import json
import time
import requests


BASE_URL_TCE = "https://api-dados-abertos.tce.ce.gov.br/sim"

TIMEOUT = 30


def _fazer_requisicao_tce(endpoint, params):
    """
    Executa uma requisição GET na API do TCE-CE.
    """

    url = f"{BASE_URL_TCE}/{endpoint}"

    for tentativa in range(3):
        try:
            resposta = requests.get(
                url, params=params, timeout=TIMEOUT,
                headers={"Accept": "application/json", "User-Agent": "ingestao-mpe/1.0"},
            )
            if resposta.status_code in (429, 500, 502, 503, 504) and tentativa < 2:
                time.sleep(2 ** tentativa)
                continue
            resposta.raise_for_status()
            return resposta.json()
        except (requests.exceptions.Timeout, requests.exceptions.ConnectionError):
            if tentativa == 2:
                raise
            time.sleep(2 ** tentativa)


def _buscar_todas_paginas(endpoint, params):
    """Busca todas as páginas; falhas não são tratadas como resultado vazio."""
    quantidade = params["$count"]
    if isinstance(quantidade, bool) or not isinstance(quantidade, int) or not 1 <= quantidade <= 1000:
        raise ValueError("quantidade deve ser um inteiro entre 1 e 1000")

    params = dict(params)
    # A API exige AAAAMMDD, mesmo quando a entrada usa hífens.
    for campo in ("data_inicio", "data_fim"):
        texto = str(params[campo]).strip()
        formato = "%Y-%m-%d" if "-" in texto else "%Y%m%d"
        try:
            params[campo] = datetime.strptime(texto, formato).strftime("%Y%m%d")
        except ValueError as erro:
            raise ValueError(f"{campo}: use AAAA-MM-DD ou AAAAMMDD") from erro
    if params["data_inicio"] > params["data_fim"]:
        raise ValueError("data_inicio deve ser anterior ou igual a data_fim")
    registros = []
    paginas_vistas = set()
    while True:
        dados = _fazer_requisicao_tce(endpoint, params)
        if not isinstance(dados, dict) or not isinstance(dados.get("elements"), list):
            raise ValueError(f"Resposta inesperada do TCE em {endpoint}: falta a lista elements")
        pagina = dados["elements"]
        if not pagina:
            break
        if any(not isinstance(item, dict) for item in pagina):
            raise ValueError(f"Registros inválidos em {endpoint}")
        # Evita loop infinito se o servidor ignorar o deslocamento.
        assinatura = json.dumps(pagina, sort_keys=True, ensure_ascii=False)
        if assinatura in paginas_vistas:
            raise RuntimeError(f"TCE repetiu uma página em {endpoint}; coleta interrompida")
        paginas_vistas.add(assinatura)
        registros.extend(pagina)
        if len(pagina) < quantidade:
            break
        params["$start_index"] += len(pagina)
    print(f"TCE {endpoint}: {len(registros)} registros")
    return registros


def buscar_itens_tce(
    codigo_municipio,
    data_inicio,
    data_fim,
    quantidade=1000,
):
    """
    Busca todos os itens. O período filtra a autuação do processo, não a vitória.
    """

    params = {
        "codigo_municipio": codigo_municipio,
        "data_inicio": data_inicio,
        "data_fim": data_fim,
        "$format": "json",
        "$count": quantidade,
        "$start_index": 0,
    }

    return _buscar_todas_paginas("itens_compoem_bens_servicos", params)

def buscar_dotacoes_tce(
    codigo_municipio,
    data_inicio,
    data_fim,
    quantidade=1000,
):
    """Busca todas as páginas das dotações utilizadas nas contratações."""

    params = {
        "codigo_municipio": codigo_municipio,
        "data_inicio": data_inicio,
        "data_fim": data_fim,
        "$format": "json",
        "$count": quantidade,
        "$start_index": 0,
    }

    return _buscar_todas_paginas(
        "dotacoes_utilizadas_contratacoes",
        params,
    )