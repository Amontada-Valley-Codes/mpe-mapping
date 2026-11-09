"""Ingestão automática: do mês anterior ao atual para os mais antigos.

Com DADOS_INGESTAO_AUTOMATICA=1 o servidor sobe uma thread que, em ciclos:

  1. processa o mês anterior ao atual (todos os municípios) com `fluxo_ingestao`,
     sempre com `forcar_reprocessamento=True`: mesmo um mês já concluído em um ciclo
     anterior é rebaixado e regravado, para pegar valores que o TCE tenha atualizado
     depois (upsert por referência: só o que realmente mudou é sobrescrito no banco);
  2. depois o anterior a ele, e assim por diante até completar a janela de
     DADOS_INGESTAO_AUTOMATICA_ANOS (4 por padrão = os últimos 48 meses fechados);
  3. se o OpenCNPJ bloquear (ou o mês falhar), espera alguns minutos e repete o mesmo mês;
  4. terminado o ciclo, dorme algumas horas e recomeça do mês anterior ao atual outra vez,
     reprocessando a janela inteira. A janela é recalculada a cada ciclo: quando vira o
     mês, entra o novo mês anterior e sai o mais antigo.

CNPJ já resolvido com sucesso no OpenCNPJ não é reconsultado (fica salvo em `empresas`/na
base local da Receita), então reprocessar a janela inteira todo ciclo não repete consultas
desnecessárias: só os CNPJs ainda pendentes continuam batendo na API. O limite de 100
consultas por minuto ao OpenCNPJ é de `opencnpj.LIMITADOR`; uma trava no Postgres garante
uma única instância rodando por vez, senão dois processos somariam mais de 100 por minuto.
"""
import logging
import os
import threading
from calendar import monthrange
from contextlib import contextmanager
from datetime import date

logger = logging.getLogger(__name__)

ESPERA_PADRAO_SEGUNDOS = 10 * 60
INTERVALO_OCIOSO_PADRAO_SEGUNDOS = 6 * 3600
MAX_PASSADAS_POR_MES = 3
ANOS_PADRAO = 4
CHAVE_TRAVA = 7_340_021  # pg_advisory_lock: único para a ingestão automática do dados


def meses_alvo(hoje: date, quantidade: int) -> list[tuple[int, int]]:
    """(ano, mês) dos `quantidade` meses fechados que antecedem `hoje`, do mais novo para o mais velho."""
    ano, mes = hoje.year, hoje.month
    meses = []
    for _ in range(quantidade):
        ano, mes = (ano - 1, 12) if mes == 1 else (ano, mes - 1)
        meses.append((ano, mes))
    return meses


@contextmanager
def trava_unica_no_banco(chave: int = CHAVE_TRAVA):
    """Rende True se esta instância ganhou a trava `chave`; False se outra já está rodando.

    Cada ingestão automática (TCE, PNCP, ...) deve usar sua própria chave, senão uma trava
    pela do TCE bloquearia a do PNCP (e vice-versa) sem necessidade — elas não concorrem
    pelo mesmo recurso.
    """
    from sqlalchemy import text

    from app.database.db import engine

    # AUTOCOMMIT: a conexão fica ocupada por horas e não pode ficar "idle in transaction".
    with engine.connect().execution_options(isolation_level="AUTOCOMMIT") as conexao:
        obtida = bool(conexao.execute(text("select pg_try_advisory_lock(:k)"), {"k": chave}).scalar())
        try:
            yield obtida
        finally:
            if obtida:
                conexao.execute(text("select pg_advisory_unlock(:k)"), {"k": chave})


def _fluxo_padrao(**kwargs):
    from app.service.fluxo_ingestao import fluxo_ingestao

    return fluxo_ingestao(**kwargs)


class IngestaoAutomatica:
    def __init__(self, *, fluxo=_fluxo_padrao, hoje=date.today, meses=ANOS_PADRAO * 12,
                 espera_segundos=ESPERA_PADRAO_SEGUNDOS, intervalo_ocioso_segundos=INTERVALO_OCIOSO_PADRAO_SEGUNDOS,
                 max_passadas=MAX_PASSADAS_POR_MES, trava=trava_unica_no_banco):
        self._fluxo = fluxo
        self._hoje = hoje
        self._meses = meses
        self._espera = espera_segundos
        self._ocioso = intervalo_ocioso_segundos
        self._max_passadas = max_passadas
        self._trava = trava
        self._parar = threading.Event()
        self._thread = None

    # --- um mês -----------------------------------------------------------------------------
    def processar_mes(self, ano: int, mes: int) -> bool:
        """Roda o mês até concluir. Devolve False só se o servidor pediu para parar.

        Bloqueio do OpenCNPJ: espera e repete sem limite (é só aguardar o bloqueio passar).
        Falha comum (município com erro, exceção): repete até `max_passadas` e então segue
        para o mês mais antigo; o que falhou fica no controle e é refeito no próximo ciclo.
        """
        periodo = dict(
            data_inicial=f"{ano}{mes:02d}01",
            data_final=f"{ano}{mes:02d}{monthrange(ano, mes)[1]:02d}",
        )
        falhas_comuns = 0
        while not self._parar.is_set():
            bloqueado = False
            try:
                resultado = self._fluxo(
                    municipios=None, forcar_reprocessamento=True, sinal_parada=self._parar, **periodo,
                )
            except Exception:
                logger.exception("Ingestão automática | %04d-%02d | exceção", ano, mes)
                resultado = None

            if resultado is not None:
                bloqueado = bool(resultado.get("interrompida"))
                if not bloqueado and not resultado.get("total_falhas"):
                    logger.info("Ingestão automática | %04d-%02d | concluído: %s", ano, mes, {
                        k: resultado.get(k) for k in ("etapas_concluidas", "etapas_sem_dados",
                                                      "etapas_parciais", "etapas_ignoradas")})
                    return True

            if not bloqueado:
                falhas_comuns += 1
                if falhas_comuns >= self._max_passadas:
                    logger.warning("Ingestão automática | %04d-%02d | segue para o mês anterior após %d tentativas; "
                                   "o que falhou será refeito no próximo ciclo", ano, mes, falhas_comuns)
                    return True
            logger.warning("Ingestão automática | %04d-%02d | %s; nova tentativa em %d s", ano, mes,
                           "OpenCNPJ bloqueou" if bloqueado else "mês com falhas", self._espera)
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
            logger.info("Ingestão automática | ciclo completo: %04d-%02d a %04d-%02d", *alvo[-1], *alvo[0])

    def _rodar(self) -> None:
        while not self._parar.is_set():
            try:
                with self._trava() as obtida:
                    if obtida:
                        self.executar_ciclo()
                    else:
                        logger.info("Ingestão automática | outra instância está rodando; nada a fazer agora")
            except Exception:
                logger.exception("Ingestão automática | erro no ciclo")
            self._parar.wait(self._ocioso)

    # --- ciclo de vida ----------------------------------------------------------------------
    def start(self) -> None:
        if self._thread is None:
            self._thread = threading.Thread(target=self._rodar, name="ingestao-automatica", daemon=True)
            self._thread.start()
            logger.info("Ingestão automática ligada | últimos %d meses fechados (reprocessados a cada ciclo) | "
                        "espera %d s | ciclo a cada %d s", self._meses, self._espera, self._ocioso)

    def stop(self, timeout: float = 5.0) -> None:
        self._parar.set()
        if self._thread is not None:
            self._thread.join(timeout)

    def reiniciar_agora(self, timeout: float = 30.0) -> None:
        """Interrompe o ciclo atual (mesmo em espera) e começa um novo já do mês mais recente.

        Usado depois de apagar o banco: sem isso, a ingestão só reprocessaria a janela
        inteira de novo na próxima espera/ciclo (minutos a horas depois). Se a thread
        estiver no meio de uma chamada ao TCE/OpenCNPJ (não dá para interromper), desiste
        sem reiniciar: ela vai parar sozinha ao notar o pedido, e segue no ciclo normal
        (que já reprocessa tudo de qualquer forma).
        """
        thread_antiga = self._thread
        self._parar.set()
        if thread_antiga is not None:
            thread_antiga.join(timeout)
            if thread_antiga.is_alive():
                logger.warning(
                    "Ingestão automática | reinício pedido, mas a thread ainda está em uma "
                    "chamada; ela vai parar sozinha e o reinício não entra em paralelo com ela"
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


def ingestao_automatica_do_ambiente() -> IngestaoAutomatica | None:
    """Lê DADOS_INGESTAO_AUTOMATICA* do ambiente; None se não estiver ligada."""
    if os.getenv("DADOS_INGESTAO_AUTOMATICA", "").strip().lower() not in {"1", "true", "sim"}:
        return None
    return IngestaoAutomatica(
        meses=_inteiro_positivo("DADOS_INGESTAO_AUTOMATICA_ANOS", str(ANOS_PADRAO)) * 12,
        espera_segundos=_inteiro_positivo("DADOS_INGESTAO_AUTOMATICA_ESPERA_MINUTOS", "10") * 60,
        intervalo_ocioso_segundos=_inteiro_positivo("DADOS_INGESTAO_AUTOMATICA_INTERVALO_HORAS", "6") * 3600,
    )
