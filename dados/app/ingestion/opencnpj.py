import re
import time

import requests

BASE_URL_OPENCNPJ = "https://api.opencnpj.org"
TIMEOUT = (10, 30)


def normalizar_cnpj(cnpj):
    """Remove máscara e espaços sem converter para inteiro ou inventar zeros."""
    if cnpj is None:
        return ""
    return re.sub(r"[.\/\-\s]", "", str(cnpj))


def buscar_empresa_opencnpj(cnpj, detalhar=False):
    """Mantém dict/None por padrão; detalhar=True inclui status e erro.

    Faz até três tentativas para falhas temporárias. Uma falha cadastral
    não deve excluir uma vencedora identificada nos itens do TCE.
    """
    cnpj = normalizar_cnpj(cnpj)
    resultado = {"cnpj": cnpj, "status": "cnpj_invalido", "dados": None, "erro": None}
    if len(cnpj) != 14 or not cnpj.isascii() or not cnpj.isdigit():
        resultado["erro"] = "CNPJ deve conter 14 dígitos; documento original precisa de revisão."
        return resultado if detalhar else None

    for tentativa in range(3):
        try:
            resposta = requests.get(
                f"{BASE_URL_OPENCNPJ}/{cnpj}", timeout=TIMEOUT,
                headers={"Accept": "application/json", "User-Agent": "ingestao-mpe/1.0"},
            )
            if resposta.status_code == 404:
                resultado.update(status="nao_encontrado", erro="CNPJ não encontrado no OpenCNPJ")
                break
            if resposta.status_code in (429, 500, 502, 503, 504) and tentativa < 2:
                time.sleep(2 ** tentativa)
                continue
            resposta.raise_for_status()
            dados = resposta.json()
            if not isinstance(dados, dict) or normalizar_cnpj(dados.get("cnpj")) != cnpj:
                resultado.update(status="resposta_invalida", erro="Resposta sem o CNPJ solicitado")
                break
            resultado.update(status="sucesso", dados=dados, erro=None)
            break
        except requests.exceptions.Timeout as erro:
            resultado.update(status="timeout", erro=str(erro))
        except requests.exceptions.JSONDecodeError as erro:
            resultado.update(status="resposta_invalida", erro=str(erro))
            break
        except requests.exceptions.RequestException as erro:
            resultado.update(status="erro_consulta", erro=str(erro))
            # HTTP não temporário não precisa de nova tentativa.
            if getattr(erro, "response", None) is not None:
                break
        if tentativa < 2:
            time.sleep(2 ** tentativa)

    return resultado if detalhar else resultado["dados"]
