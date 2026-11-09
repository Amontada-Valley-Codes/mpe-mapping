import threading
import time
from contextlib import contextmanager
from datetime import date

import pytest

from app.service import ingestao_automatica_pncp as auto_pncp
from app.service.ingestao_automatica import meses_alvo
from app.service.ingestao_automatica_pncp import IngestaoAutomaticaPNCP

OK = {"status": "concluido", "gravadas": 3, "falhas_por_modalidade": {}}
FALHA = {"status": "parcial", "gravadas": 0, "falhas_por_modalidade": {6: "timeout"}}


def montar(respostas, **kwargs):
    """Fluxo falso: cada chamada consome a próxima resposta de `respostas[(ano,mes)]` (ou OK)."""
    chamadas = []

    def fluxo(**k):
        chave = (int(k["data_inicial"][:4]), int(k["data_inicial"][4:6]))
        chamadas.append((chave, k.get("uf"), k["data_inicial"], k["data_final"]))
        fila = respostas.get(chave)
        resposta = fila.pop(0) if fila else OK
        if isinstance(resposta, Exception):
            raise resposta
        return resposta

    kwargs.setdefault("espera_segundos", 0)
    return IngestaoAutomaticaPNCP(fluxo=fluxo, hoje=lambda: date(2026, 10, 29), meses=3, **kwargs), chamadas


def test_ciclo_percorre_os_meses_com_uf_ce_por_padrao():
    ia, chamadas = montar({})
    ia.executar_ciclo()
    assert [c[0] for c in chamadas] == [(2026, 9), (2026, 8), (2026, 7)]
    assert all(c[1] == "CE" for c in chamadas)
    assert chamadas[0][2:] == ("20260901", "20260930")
    assert chamadas[1][2:] == ("20260801", "20260831")


def test_ciclo_reconsulta_o_mesmo_mes_mesmo_sem_falha_nenhum_pedido_de_pular():
    """Não existe status 'concluído para sempre': rodar de novo é o que atualiza os dados."""
    ia, chamadas = montar({})
    ia.executar_ciclo()
    ia.executar_ciclo()
    assert [c[0] for c in chamadas] == [(2026, 9), (2026, 8), (2026, 7)] * 2


def test_falha_de_modalidade_repete_ate_o_limite_e_segue_para_o_mes_anterior():
    ia, chamadas = montar({(2026, 9): [FALHA] * 10}, max_passadas=3)
    ia.executar_ciclo()
    assert [c[0] for c in chamadas] == [(2026, 9)] * 3 + [(2026, 8), (2026, 7)]


@pytest.mark.parametrize("falha", [FALHA, RuntimeError("PNCP fora")])
def test_excecao_e_tratada_como_falha_comum(falha):
    ia, chamadas = montar({(2026, 9): [falha]}, max_passadas=1)
    ia.executar_ciclo()
    assert [c[0] for c in chamadas] == [(2026, 9), (2026, 8), (2026, 7)]


def test_espera_configurada_entre_tentativas():
    ia, _ = montar({(2026, 9): [FALHA]}, espera_segundos=120)
    esperas = []
    ia._parar.wait = lambda t=None: esperas.append(t) or False
    ia.executar_ciclo()
    assert esperas == [120]


def test_pedido_de_parada_interrompe_o_ciclo():
    ia, chamadas = montar({(2026, 9): [FALHA]})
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
    @contextmanager
    def livre():
        yield True

    ia, chamadas = montar({}, trava=livre, intervalo_ocioso_segundos=999)
    ia.start()
    time.sleep(0.1)
    antes = len(chamadas)
    assert antes > 0

    ia.reiniciar_agora()
    time.sleep(0.1)
    ia.stop()

    assert len(chamadas) > antes
    assert [c[0] for c in chamadas[antes:antes + 3]] == [(2026, 9), (2026, 8), (2026, 7)]


def test_reiniciar_agora_desiste_se_a_thread_nao_parar_a_tempo():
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


def test_trava_do_pncp_usa_chave_diferente_da_do_tce():
    from app.service.ingestao_automatica import CHAVE_TRAVA as CHAVE_TCE

    assert auto_pncp.CHAVE_TRAVA != CHAVE_TCE


def test_ambiente(monkeypatch):
    for nome in ("DADOS_INGESTAO_AUTOMATICA_PNCP", "DADOS_INGESTAO_AUTOMATICA_PNCP_ANOS",
                 "DADOS_INGESTAO_AUTOMATICA_PNCP_ESPERA_MINUTOS", "DADOS_INGESTAO_AUTOMATICA_PNCP_INTERVALO_HORAS"):
        monkeypatch.delenv(nome, raising=False)
    assert auto_pncp.ingestao_automatica_pncp_do_ambiente() is None

    monkeypatch.setenv("DADOS_INGESTAO_AUTOMATICA_PNCP", "1")
    ia = auto_pncp.ingestao_automatica_pncp_do_ambiente()
    assert (ia._meses, ia._espera, ia._ocioso) == (48, 60, 6 * 3600)

    monkeypatch.setenv("DADOS_INGESTAO_AUTOMATICA_PNCP_ANOS", "3")
    monkeypatch.setenv("DADOS_INGESTAO_AUTOMATICA_PNCP_ESPERA_MINUTOS", "5")
    ia = auto_pncp.ingestao_automatica_pncp_do_ambiente()
    assert (ia._meses, ia._espera) == (36, 300)

    monkeypatch.setenv("DADOS_INGESTAO_AUTOMATICA_PNCP_ANOS", "tres")
    with pytest.raises(ValueError, match="inteiro positivo"):
        auto_pncp.ingestao_automatica_pncp_do_ambiente()


def test_servidor_sobe_sem_a_ingestao_automatica_pncp(monkeypatch):
    # setenv (não delenv): o .env real pode ter a automática ligada para valer, e o
    # dotenv recarrega a variável do arquivo se o teste só apagá-la do ambiente.
    monkeypatch.setenv("DADOS_INGESTAO_AUTOMATICA_PNCP", "0")
    monkeypatch.setenv("DADOS_INGESTAO_AUTOMATICA", "0")
    import os

    os.environ.setdefault("DADOS_DATABASE_URL", "postgresql://u:p@localhost:5432/x")
    pytest.importorskip("httpx")
    from fastapi.testclient import TestClient

    from app.main import app

    antes = {t.name for t in threading.enumerate()}
    with TestClient(app):
        depois = {t.name for t in threading.enumerate()} - antes
        assert "ingestao-automatica-pncp" not in depois
        assert "ingestao-automatica" not in depois


def test_meses_alvo_reaproveitado_do_modulo_tce():
    assert meses_alvo(date(2026, 10, 29), 3) == [(2026, 9), (2026, 8), (2026, 7)]
