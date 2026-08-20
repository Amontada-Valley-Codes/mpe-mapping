import pandas as pd
from database.db import SessionLocal, engine
from models.model import LicitacaoItemVencedor


def get_db():
    """
    Lê a tabela ChuvaSafraMerge e devolve um DataFrame com colunas:

    """
    db = SessionLocal()
    try:
        query = db.query(LicitacaoItemVencedor).statement
        df = pd.read_sql(query, engine)
        return df
    finally:
        # fecha a sessão mesmo se pd.read_sql der erro no meio do caminho
        db.close()
        
