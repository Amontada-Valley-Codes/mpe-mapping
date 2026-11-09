"""Ingestão automática do PNCP: do mês anterior ao atual para os mais antigos.

Com DADOS_INGESTAO_AUTOMATICA_PNCP=1 o servidor sobe uma thread que, em ciclos:

  1. consulta o PNCP (UF CE) com `fluxo_pncp`, mês a mês, do anterior ao atual para os
     mais antigos, até completar a janela de DADOS_INGESTAO_AUTOMATICA_PNCP_ANOS (4 por
     padrão = os últimos 48 meses fechados);
  2. cada licitação é gravada por upsert pelo número de controle PNCP e sobrescrita pela
     versão mais recente (ver `limpeza/limpar_pncp.py`) — não existe flag de reprocessamento
     aqui porque não é preciso: basta rodar o mesmo período de novo para pegar atualizações;
  3. se um mês falhar (erro de comunicação com o PNCP — a sessão HTTP já tenta de novo
     sozinha em 429/500/502/503/504 antes de chegar aqui), espera alguns minutos e tenta de
     novo até MAX_PASSADAS_POR_MES vezes, depois segue para o mês anterior (o que faltou é
     refeito no próximo ciclo);
  4. terminado o ciclo, dorme algumas horas e recomeça do mês anterior ao atual outra vez.

Independente do ciclo automático do TCE (`ingestao_automatica.py`): threads e travas no
Postgres distintas, não concorrem pelo mesmo recurso nem compartilham limite de requisições.
"""
import logging
import os
import threading
from calendar import monthrange
from datetime import date

from app.service.ingestao_automatica import meses_alvo, trava_unica_no_banco

logger = logging.getLogger(__name__)

ESPERA_PADRAO_SEGUNDOS = 60
INTERVALO_OCIOSO_PADRAO_SEGUNDOS = 6 * 3600
MAX_PASSADAS_POR_MES = 3
ANOS_PADRAO = 4
CHAVE_TRAVA = 7_340_022  # pg_advisory_lock: único para a ingestão automática do PNCP (distinto do TCE)


def _trava_padrao():
    return trava_unica_no_banco(CHAVE_TRAVA)


def _fluxo_padrao(**kwargs):
    from app.service.fluxo_pncp import fluxo_pncp

    return fluxo_pncp(**kwargs)


class IngestaoAutomaticaPNCP:
    def __init__(self, *, fluxo=_fluxo_padrao, hoje=date.today, meses=ANOS_PADRAO * 12,
                 espera_segundos=ESPERA_PADRAO_SEGUNDOS, intervalo_ocioso_segundos=INTERVALO_OCIOSO_PADRAO_SEGUNDOS,
                 max_passadas=MAX_PASSADAS_POR_MES, trava=_trava_padrao, uf="CE"):
        self._fluxo = fluxo
        self._hoje = hoje
        self._meses = meses
        self._espera = espera_segundos
        self._ocioso = intervalo_ocioso_segundos
        self._max_passadas = max_passadas
        self._trava = trava
        self._uf = uf
        self._parar = threading.Event()
        self._thread = None

    # --- um mês -----------------------------------------------------------------------------
    def processar_mes(self, ano: int, mes: int) -> bool:
        """Roda o mês até concluir (sem falha de modalidade). Devolve False só se pediram parar.

        Falha (exceção, ou alguma modalidade com erro de comunicação): repete até
        `max_passadas` e então segue para o mês mais antigo; o que faltou é refeito no
        próximo ciclo, quando o período é consultado de novo.
        """
        periodo = dict(
            data_inicial=f"{ano}{mes:02d}01",
            data_final=f"{ano}{mes:02d}{monthrange(ano, mes)[1]:02d}",
        )
        falhas = 0
        while not self._parar.is_set():
            try:
                resultado = self._fluxo(uf=self._uf, **periodo)
            except Exception:
                logger.exception("Ingestão automática PNCP | %04d-%02d | exceção", ano, mes)
                resultado = None

            if resultado is not None and not resultado.get("falhas_por_modalidade"):
                logger.info("Ingestão automática PNCP | %04d-%02d | concluído: %d gravada(s)",
                            ano, mes, resultado.get("gravadas", 0))
                return True

            falhas += 1
            if falhas >= self._max_passadas:
                logger.warning("Ingestão automática PNCP | %04d-%02d | segue para o mês anterior após %d "
                               "tentativas; o que faltou é refeito no próximo ciclo", ano, mes, falhas)
                return True
            logger.warning("Ingestão automática PNCP | %04d-%02d | falha; nova tentativa em %d s",
                           ano, mes, self._espera)
            if self._parar.wait(self._espera):
                break
        return False

    # --- um ciclo ---------------------------------------------------------------------------
    def executar_ciclo(self) -> None:
        alvo = meses_alvo(self._hoje(), self._meses)
        for ano, mes in alvo:
            if not self.processar_mes(ano, mes):
                return
        if alvo:
            logger.info("Ingestão automática PNCP | ciclo completo: %04d-%02d a %04d-%02d", *alvo[-1], *alvo[0])

    def _rodar(self) -> None:
        while not self._parar.is_set():
            try:
                with self._trava() as obtida:
                    if obtida:
                        self.executar_ciclo()
                    else:
                        logger.info("Ingestão automática PNCP | outra instância está rodando; nada a fazer agora")
            except Exception:
                logger.exception("Ingestão automática PNCP | erro no ciclo")
            self._parar.wait(self._ocioso)

    # --- ciclo de vida ----------------------------------------------------------------------
    def start(self) -> None:
        if self._thread is None:
            self._thread = threading.Thread(target=self._rodar, name="ingestao-automatica-pncp", daemon=True)
            self._thread.start()
            logger.info("Ingestão automática PNCP ligada | últimos %d meses fechados (sempre atualizados) | "
                        "espera %d s | ciclo a cada %d s", self._meses, self._espera, self._ocioso)

    def stop(self, timeout: float = 5.0) -> None:
        self._parar.set()
        if self._thread is not None:
            self._thread.join(timeout)

    def reiniciar_agora(self, timeout: float = 30.0) -> None:
        """Interrompe o ciclo atual (mesmo em espera) e começa um novo já do mês mais recente.

        Usado depois de apagar o banco: sem isso, a ingestão só reprocessaria a janela
        inteira de novo na próxima espera/ciclo (minutos a horas depois). Se a thread
        estiver no meio de uma chamada ao PNCP (não dá para interromper), desiste sem
        reiniciar: ela vai parar sozinha ao notar o pedido, e segue no ciclo normal (que
        já reconsulta tudo de qualquer forma).
        """
        thread_antiga = self._thread
        self._parar.set()
        if thread_antiga is not None:
            thread_antiga.join(timeout)
            if thread_antiga.is_alive():
                logger.warning(
                    "Ingestão automática PNCP | reinício pedido, mas a thread ainda está em "
                    "uma chamada; ela vai parar sozinha e o reinício não entra em paralelo com ela"
                )
                return
        self._parar = threading.Event()
        self._thread = None
        self.start()


def _inteiro_positivo(nome: str, padrao: str) -> int:
    valor = os.getenv(nome, padrao).strip()
    if not valor.isdigit() or int(valor) < 1:
        raise ValueError(f"{nome} deve ser um inteiro positivo, recebido {valor!r}.")
    return int(valor)


def ingestao_automatica_pncp_do_ambiente() -> IngestaoAutomaticaPNCP | None:
    """Lê DADOS_INGESTAO_AUTOMATICA_PNCP* do ambiente; None se não estiver ligada."""
    if os.getenv("DADOS_INGESTAO_AUTOMATICA_PNCP", "").strip().lower() not in {"1", "true", "sim"}:
        return None
    return IngestaoAutomaticaPNCP(
        meses=_inteiro_positivo("DADOS_INGESTAO_AUTOMATICA_PNCP_ANOS", str(ANOS_PADRAO)) * 12,
        espera_segundos=_inteiro_positivo("DADOS_INGESTAO_AUTOMATICA_PNCP_ESPERA_MINUTOS", "1") * 60,
        intervalo_ocioso_segundos=_inteiro_positivo("DADOS_INGESTAO_AUTOMATICA_PNCP_INTERVALO_HORAS", "6") * 3600,
    )
