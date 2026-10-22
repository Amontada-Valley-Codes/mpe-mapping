from datetime import date, datetime, timezone

from sqlalchemy import select

from app.database.db import Base, SessionLocal, engine
from app.models.model import ControleIngestao


STATUS_FINALIZADOS = {"concluido", "sem_dados"}


def criar_tabela_controle() -> None:
    Base.metadata.create_all(bind=engine, tables=[ControleIngestao.__table__])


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
        registro.tentativas = (registro.tentativas or 0) + 1
        registro.iniciado_em = agora
        registro.finalizado_em = None
        registro.erro = None

    return True


def registrar_falha(municipio: str, ano: int, mes: int, erro: str) -> None:
    with SessionLocal.begin() as db:
        stmt = select(ControleIngestao).where(
            ControleIngestao.codigo_municipio == municipio,
            ControleIngestao.ano == ano,
            ControleIngestao.mes == mes,
        ).with_for_update()
        registro = db.execute(stmt).scalar_one_or_none()
        if registro is None:
            raise RuntimeError(f"Controle inexistente: {municipio}/{ano}-{mes:02d}")
        registro.status = "falhou"
        registro.erro = str(erro)[:3000]
        registro.finalizado_em = datetime.now(timezone.utc)
