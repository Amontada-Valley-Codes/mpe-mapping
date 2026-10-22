import logging
from datetime import datetime, timezone

from sqlalchemy import select

from app.database.db import SessionLocal
from app.database.upsert import upsert_bulk
from app.models.model import ControleIngestao, Dotacao, Empresa, ItemLicitacao


logger = logging.getLogger(__name__)
TAMANHO_LOTE = 1000


def salvar_em_lotes(db, model, dados: list[dict], chave: str, tamanho_lote: int = TAMANHO_LOTE):
    if tamanho_lote < 1:
        raise ValueError("O tamanho do lote deve ser maior que zero.")

    total = len(dados)
    for inicio in range(0, total, tamanho_lote):
        lote = dados[inicio:inicio + tamanho_lote]
        upsert_bulk(db, model, lote, chave)

    if total:
        logger.info("Lotes processados | %s: %d", model.__name__, total)


def _finalizar_controle(db, controle: dict, dados: dict) -> None:
    stmt = select(ControleIngestao).where(
        ControleIngestao.codigo_municipio == controle["codigo_municipio"],
        ControleIngestao.ano == controle["ano"],
        ControleIngestao.mes == controle["mes"],
    ).with_for_update()
    registro = db.execute(stmt).scalar_one_or_none()
    if registro is None or registro.status != "em_andamento":
        raise RuntimeError("Controle de ingestão não iniciado ou em status inesperado.")

    if controle["status"] not in {"concluido", "sem_dados", "parcial"}:
        raise ValueError("Status de finalização inválido.")

    registro.status = controle["status"]
    registro.quantidade_empresas = len(dados["empresas"])
    registro.quantidade_itens = len(dados["itens_licitacao"])
    registro.quantidade_dotacoes = len(dados["dotacoes"])
    registro.finalizado_em = datetime.now(timezone.utc)
    registro.erro = None


def salvar_no_banco(data: dict, *, controle: dict | None = None) -> None:
    """Persiste empresas, itens, dotações e o controle em uma transação."""
    db = SessionLocal()
    try:
        salvar_em_lotes(db, Empresa, data["empresas"], "cnpj")
        salvar_em_lotes(db, ItemLicitacao, data["itens_licitacao"], "id_item")
        salvar_em_lotes(db, Dotacao, data["dotacoes"], "id_dotacao")

        if controle is not None:
            _finalizar_controle(db, controle, data)

        db.commit()
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()
