import logging
from datetime import date, datetime, timezone

from sqlalchemy import inspect, select

from app.database.db import SessionLocal, engine
from app.models.model import ControleIngestao

logger = logging.getLogger(__name__)

STATUS_FINALIZADOS = {"concluido", "sem_dados"}


def criar_tabela_controle() -> None:
    """A tabela vem das migrações; aqui só se confere que elas já rodaram."""
    if not inspect(engine).has_table(ControleIngestao.__tablename__):
        raise RuntimeError(
            "Tabela controle_ingestao não existe. Rode as migrações: "
            "cd dados && .venv/bin/python -m app.database.migrar"
        )


def obter_status(municipio: str, ano: int, mes: int) -> str | None:
    with SessionLocal() as db:
        stmt = select(ControleIngestao.status).where(
            ControleIngestao.codigo_municipio == municipio,
            ControleIngestao.ano == ano,
            ControleIngestao.mes == mes,
        )
        return db.execute(stmt).scalar_one_or_none()


def iniciar_controle(
    municipio: str,
    ano: int,
    mes: int,
    data_inicio: date,
    data_fim: date,
    forcar_reprocessamento: bool = False,
) -> bool:
    with SessionLocal.begin() as db:
        stmt = select(ControleIngestao).where(
            ControleIngestao.codigo_municipio == municipio,
            ControleIngestao.ano == ano,
            ControleIngestao.mes == mes,
        ).with_for_update()
        registro = db.execute(stmt).scalar_one_or_none()

        if registro and registro.status in STATUS_FINALIZADOS and not forcar_reprocessamento:
            return False

        agora = datetime.now(timezone.utc)
        if registro is None:
            registro = ControleIngestao(
                codigo_municipio=municipio,
                ano=ano,
                mes=mes,
                data_inicio=data_inicio,
                data_fim=data_fim,
            )
            db.add(registro)

        registro.data_inicio = data_inicio
        registro.data_fim = data_fim
        registro.status = "em_andamento"
        registro.quantidade_empresas = 0
        registro.quantidade_itens = 0
        registro.quantidade_dotacoes = 0
        registro.quantidade_empenhos = 0
        registro.quantidade_pagamentos = 0
        registro.quantidade_estornos = 0
        registro.valor_pago_liquido = 0
        registro.tentativas = (registro.tentativas or 0) + 1
        registro.iniciado_em = agora
        registro.finalizado_em = None
        registro.erro = None

    return True


def registrar_falha(
    municipio: str, ano: int, mes: int, erro: str, *, ignorar_se_ausente: bool = False,
) -> None:
    """ignorar_se_ausente=True: se o controle já não existe (banco apagado no meio da
    chamada), só loga e segue — em vez de levantar, o que abafaria o erro original."""
    with SessionLocal.begin() as db:
        stmt = select(ControleIngestao).where(
            ControleIngestao.codigo_municipio == municipio,
            ControleIngestao.ano == ano,
            ControleIngestao.mes == mes,
        ).with_for_update()
        registro = db.execute(stmt).scalar_one_or_none()
        if registro is None:
            if ignorar_se_ausente:
                logger.warning(
                    "Controle inexistente (banco provavelmente apagado durante a ingestão): "
                    "%s/%04d-%02d", municipio, ano, mes,
                )
                return
            raise RuntimeError(f"Controle inexistente: {municipio}/{ano}-{mes:02d}")
        registro.status = "falhou"
        registro.erro = str(erro)[:3000]
        registro.finalizado_em = datetime.now(timezone.utc)
