import re
import time
from collections import deque
from datetime import datetime, timezone
from threading import Lock
from email.utils import parsedate_to_datetime

import requests

BASE_URL_OPENCNPJ = "https://api.opencnpj.org"
TIMEOUT = (10, 30)

# Limite duro de requisições ao OpenCNPJ. A margem cobre o intervalo entre reservar
# a vaga e a requisição sair de fato, e diferenças de relógio com o servidor.
REQUISICOES_POR_MINUTO = 100
JANELA_SEGUNDOS = 60.0
MARGEM_SEGURANCA_SEGUNDOS = 1.0


class LimitadorTaxa:
    """Janela deslizante: no máximo `maximo` reservas em qualquer intervalo `janela`.

    Seguro entre threads. `aguardar()` bloqueia até haver vaga e a reserva antes de
    devolver, então duas threads nunca recebem a mesma vaga.
    """

    def __init__(self, maximo, janela, *, relogio=time.monotonic, dormir=time.sleep):
        if maximo < 1 or janela <= 0:
            raise ValueError('maximo deve ser >= 1 e janela > 0')
        self.maximo = maximo
        self.janela = janela
        self._relogio = relogio
        self._dormir = dormir
        self._marcas = deque()
        self._trava = Lock()

    def aguardar(self):
        while True:
            with self._trava:
                agora = self._relogio()
                while self._marcas and agora - self._marcas[0] >= self.janela:
                    self._marcas.popleft()
                if len(self._marcas) < self.maximo:
                    self._marcas.append(agora)
                    return
                espera = self.janela - (agora - self._marcas[0])
            self._dormir(max(espera, 0.001))


# Único para o processo: vale para todos os trabalhadores e todas as chamadas de
# buscar_dados (município/mês), inclusive as novas tentativas.
LIMITADOR = LimitadorTaxa(REQUISICOES_POR_MINUTO, JANELA_SEGUNDOS + MARGEM_SEGURANCA_SEGUNDOS)


class OpenCNPJBloqueado(RuntimeError):
    """O OpenCNPJ recusou a consulta com HTTP 403 (desafio anti-bot do Cloudflare).

    Insistir só gera mais tráfego para um IP já barrado; quem coleta em lote deve parar.
    """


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
            LIMITADOR.aguardar()  # cada tentativa HTTP conta no limite
            with sessao.get(
                f"{BASE_URL_OPENCNPJ}/{cnpj}", timeout=TIMEOUT,
                headers={"Accept": "application/json", "User-Agent": "ingestao-mpe/1.0"},
            ) as resposta:
                if resposta.status_code == 404:
                    resultado.update(status="nao_encontrado", erro="CNPJ não encontrado no OpenCNPJ")
                    break
                if resposta.status_code == 403:
                    resultado.update(status="bloqueado",
                                     erro="HTTP 403 no OpenCNPJ (bloqueio anti-bot do Cloudflare)")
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