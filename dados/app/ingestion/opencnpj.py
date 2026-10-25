import re
import time
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime

import requests

BASE_URL_OPENCNPJ = "https://api.opencnpj.org"
TIMEOUT = (10, 30)


def normalizar_cnpj(cnpj):
    """Remove máscara e espaços sem converter para inteiro ou inventar zeros."""
    if cnpj is None:
        return ""
    return re.sub(r"[.\/\-\s]", "", str(cnpj))


def buscar_empresa_opencnpj(cnpj, detalhar=False, *, sessao=None):
    """Mantém dict/None por padrão; detalhar=True inclui status e erro.

    Faz até três tentativas para falhas temporárias. Uma falha cadastral
    não deve excluir os documentos financeiros do credor identificado no TCE.
    """
    cnpj = normalizar_cnpj(cnpj)
    resultado = {"cnpj": cnpj, "status": "cnpj_invalido", "dados": None, "erro": None}
    if len(cnpj) != 14 or not cnpj.isascii() or not cnpj.isdigit():
        resultado["erro"] = "CNPJ deve conter 14 dígitos; documento original precisa de revisão."
        return resultado if detalhar else None

    if sessao is None:
        with requests.Session() as cliente:
            resultado = _consultar(cnpj, cliente)
    else:
        resultado = _consultar(cnpj, sessao)
    return resultado if detalhar else resultado['dados']


def _espera_retry_after(valor):
    if not valor:
        return 0
    try:
        return max(0, float(valor))
    except ValueError:
        try:
            data = parsedate_to_datetime(valor)
            if data.tzinfo is None:
                data = data.replace(tzinfo=timezone.utc)
            return max(0, (data - datetime.now(timezone.utc)).total_seconds())
        except (ValueError, TypeError, OverflowError):
            return 0


def _consultar(cnpj, sessao):
    resultado = {'cnpj': cnpj, 'status': 'erro_consulta', 'dados': None, 'erro': None}
    for tentativa in range(3):
        espera = 2 ** tentativa
        try:
            with sessao.get(
                f"{BASE_URL_OPENCNPJ}/{cnpj}", timeout=TIMEOUT,
                headers={"Accept": "application/json", "User-Agent": "ingestao-mpe/1.0"},
            ) as resposta:
                if resposta.status_code == 404:
                    resultado.update(status="nao_encontrado", erro="CNPJ não encontrado no OpenCNPJ")
                    break
                if resposta.status_code in (429, 500, 502, 503, 504):
                    resultado.update(status="erro_consulta", erro=f'HTTP {resposta.status_code} no OpenCNPJ')
                    espera = max(espera, _espera_retry_after(resposta.headers.get('Retry-After')))
                else:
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
            print(f'OpenCNPJ: nova tentativa {tentativa + 2}/3 | CNPJ {cnpj} | '
                  f'{resultado["erro"]} | espera {espera:.1f}s', flush=True)
            time.sleep(espera)

    return resultado