from database.db import SessionLocal
from models.model import Empresa, ItemLicitacao, Dotacao
from database.upsert import upsert_bulk

def salvar_no_banco(data: dict) -> None:
    """
    Recebe o dict já limpo (com as chaves 'empresas', 'itens_licitacao', 'dotacoes')
    e faz upsert nas 3 tabelas dentro de uma transação por tabela.
    """
    db = SessionLocal()
    try:
        upsert_bulk(db, Empresa, data["empresas"], "cnpj")
        db.commit()

        upsert_bulk(db, ItemLicitacao, data["itens_licitacao"], "id_item")
        db.commit()

        upsert_bulk(db, Dotacao, data["dotacoes"], "id_dotacao")
        db.commit()
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()