import os
import threading
import time
from contextlib import contextmanager
from datetime import date

import pytest

from app.service import ingestao_automatica as auto
from app.service.ingestao_automatica import IngestaoAutomatica, meses_alvo

OK = {"status": "sucesso", "total_falhas": 0, "interrompida": None, "etapas_concluidas": 1}
BLOQUEIO = {"status": "erro", "total_falhas": 1, "interrompida": {"motivo": "HTTP 403"}}
FALHA = {"status": "parcial", "total_falhas": 1, "interrompida": None}


def montar(respostas, **kwargs):
    """Fluxo falso: cada chamada consome a próxima resposta de `respostas[(ano,mes)]` (ou OK)."""
    chamadas = []

    def fluxo(**k):
        chave = (int(k["data_inicial"][:4]), int(k["data_inicial"][4:6]))
        chamadas.append((chave, k["municipios"], k["data_inicial"], k["data_final"]))
        fila = respostas.get(chave)
        resposta = fila.pop(0) if fila else OK
        if isinstance(resposta, Exception):
            raise resposta
        return resposta

    kwargs.setdefault("espera_segundos", 0)
    return IngestaoAutomatica(fluxo=fluxo, hoje=lambda: date(2026, 10, 29), meses=3, **kwargs), chamadas


def test_meses_do_anterior_ao_atual_para_tras():
    assert meses_alvo(date(2026, 10, 29), 3) == [(2026, 9), (2026, 8), (2026, 7)]
    assert meses_alvo(date(2026, 1, 15), 2) == [(2025, 12), (2025, 11)]
    assert meses_alvo(date(2026, 7, 1), 0) == []


def test_dois_anos_sao_24_meses_fechados_e_a_janela_anda_com_o_calendario():
    out = meses_alvo(date(2026, 10, 29), 24)
    assert len(out) == 24 and out[0] == (2026, 9) and out[-1] == (2024, 10)
    nov = meses_alvo(date(2026, 11, 2), 24)  # virou o mês: entra outubro, sai 2024-10
    assert nov[0] == (2026, 10) and nov[-1] == (2024, 11)


def test_ciclo_forca_reprocessamento_mesmo_de_mes_ja_concluido():
    """Todo ciclo reprocessa a janela inteira, para pegar valores que o TCE tenha atualizado depois."""
    chamadas = []

    def fluxo(**k):
        chamadas.append(k.get("forcar_reprocessamento"))
        return OK

    ia = IngestaoAutomatica(fluxo=fluxo, hoje=lambda: date(2026, 10, 29), meses=3, espera_segundos=0)
    ia.executar_ciclo()
    assert chamadas == [True, True, True]


def test_ciclo_percorre_todos_os_municipios_mes_a_mes():
    ia, chamadas = montar({})
    ia.executar_ciclo()
    assert [c[0] for c in chamadas] == [(2026, 9), (2026, 8), (2026, 7)]
    assert all(c[1] is None for c in chamadas)  # municipios=None: todos
    assert chamadas[0][2:] == ("20260901", "20260930")
    assert chamadas[1][2:] == ("20260801", "20260831")


def test_bloqueio_espera_e_repete_o_mesmo_mes_sem_limite():
    ia, chamadas = montar({(2026, 9): [BLOQUEIO] * 6})
    esperas = []
    ia._parar.wait = lambda t=None: esperas.append(t) or False
    ia.executar_ciclo()
    assert [c[0] for c in chamadas] == [(2026, 9)] * 7 + [(2026, 8), (2026, 7)]
    assert esperas == [0] * 6


def test_espera_configurada_entre_tentativas():
    ia, _ = montar({(2026, 9): [BLOQUEIO]}, espera_segundos=600)
    esperas = []
    ia._parar.wait = lambda t=None: esperas.append(t) or False
    ia.executar_ciclo()
    assert esperas == [600]


@pytest.mark.parametrize("falha", [FALHA, RuntimeError("banco fora")])
def test_falha_comum_repete_ate_o_limite_e_segue_para_o_mes_anterior(falha):
    ia, chamadas = montar({(2026, 9): [falha] * 10}, max_passadas=3)
    ia.executar_ciclo()
    assert [c[0] for c in chamadas] == [(2026, 9)] * 3 + [(2026, 8), (2026, 7)]


def test_pedido_de_parada_interrompe_o_ciclo():
    ia, chamadas = montar({(2026, 9): [BLOQUEIO]})
    ia._parar.wait = lambda t=None: ia._parar.set() or True
    ia.executar_ciclo()
    assert [c[0] for c in chamadas] == [(2026, 9)]


def test_sem_a_trava_nenhum_ciclo_roda():
    @contextmanager
    def ocupada():
        yield False

    ia, chamadas = montar({}, trava=ocupada, intervalo_ocioso_segundos=0.01)
    ia.start()
    time.sleep(0.1)
    ia.stop()
    assert chamadas == []


def test_com_a_trava_o_ciclo_roda_e_repete_depois_do_intervalo():
    @contextmanager
    def livre():
        yield True

    ia, chamadas = montar({}, trava=livre, intervalo_ocioso_segundos=0.05)
    ia.start()
    time.sleep(0.3)
    ia.stop()
    assert len(chamadas) >= 6  # pelo menos dois ciclos de 3 meses


def test_reiniciar_agora_interrompe_a_espera_ociosa_e_comeca_do_zero():
    """Sem reiniciar_agora, o próximo ciclo só viria depois do intervalo ocioso (aqui, 999s)."""
    @contextmanager
    def livre():
        yield True

    ia, chamadas = montar({}, trava=livre, intervalo_ocioso_segundos=999)
    ia.start()
    time.sleep(0.1)  # primeiro ciclo já rodou; a thread está na espera ociosa longa
    antes = len(chamadas)
    assert antes > 0

    ia.reiniciar_agora()
    time.sleep(0.1)
    ia.stop()

    assert len(chamadas) > antes  # não ficou esperando os 999s: já reprocessou de novo
    assert [c[0] for c in chamadas[antes:antes + 3]] == [(2026, 9), (2026, 8), (2026, 7)]


def test_reiniciar_agora_sem_nada_rodando_so_comeca():
    @contextmanager
    def livre():
        yield True

    ia, chamadas = montar({}, trava=livre, intervalo_ocioso_segundos=999)
    assert ia._thread is None

    ia.reiniciar_agora()
    time.sleep(0.1)
    ia.stop()

    assert chamadas


def test_reiniciar_agora_desiste_se_a_thread_nao_parar_a_tempo():
    """Chamada ao TCE ainda em andamento: não dá para interromper, então não inicia em paralelo."""
    class ThreadFalsaViva:
        def join(self, timeout=None):
            pass

        def is_alive(self):
            return True

    ia, _ = montar({})
    thread_antiga = ThreadFalsaViva()
    ia._thread = thread_antiga

    ia.reiniciar_agora(timeout=0.01)

    assert ia._thread is thread_antiga
    assert ia._parar.is_set()


def test_ambiente(monkeypatch):
    for nome in ("DADOS_INGESTAO_AUTOMATICA", "DADOS_INGESTAO_AUTOMATICA_ANOS",
                 "DADOS_INGESTAO_AUTOMATICA_ESPERA_MINUTOS", "DADOS_INGESTAO_AUTOMATICA_INTERVALO_HORAS"):
        monkeypatch.delenv(nome, raising=False)
    assert auto.ingestao_automatica_do_ambiente() is None

    monkeypatch.setenv("DADOS_INGESTAO_AUTOMATICA", "1")
    ia = auto.ingestao_automatica_do_ambiente()
    assert (ia._meses, ia._espera, ia._ocioso) == (48, 600, 6 * 3600)

    monkeypatch.setenv("DADOS_INGESTAO_AUTOMATICA_ANOS", "3")
    monkeypatch.setenv("DADOS_INGESTAO_AUTOMATICA_ESPERA_MINUTOS", "15")
    ia = auto.ingestao_automatica_do_ambiente()
    assert (ia._meses, ia._espera) == (36, 900)

    monkeypatch.setenv("DADOS_INGESTAO_AUTOMATICA_ANOS", "dois")
    with pytest.raises(ValueError, match="inteiro positivo"):
        auto.ingestao_automatica_do_ambiente()


def test_servidor_sobe_sem_a_ingestao_automatica(monkeypatch):
    # setenv (não delenv): o .env real pode ter a automática ligada para valer, e o
    # dotenv recarrega a variável do arquivo se o teste só apagá-la do ambiente.
    monkeypatch.setenv("DADOS_INGESTAO_AUTOMATICA", "0")
    monkeypatch.setenv("DADOS_INGESTAO_AUTOMATICA_PNCP", "0")
    os.environ.setdefault("DADOS_DATABASE_URL", "postgresql://u:p@localhost:5432/x")
    pytest.importorskip("httpx")
    from fastapi.testclient import TestClient

    from app.main import app

    antes = {t.name for t in threading.enumerate()}
    with TestClient(app):
        assert "ingestao-automatica" not in {t.name for t in threading.enumerate()} - antes
