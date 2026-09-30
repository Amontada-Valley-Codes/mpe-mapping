import pandas as pd

from database.db import SessionLocal, engine

from models.model import Empresa, ItemLicitacao, Dotacao


def get_empresas() -> pd.DataFrame:
    """Lê a tabela 'empresas' e devolve um DataFrame."""

    db = SessionLocal()

    try:
        query = db.query(Empresa).statement
        return pd.read_sql(query, engine)

    finally:
        db.close()


def get_itens_licitacao() -> pd.DataFrame:
    """Lê a tabela 'itens_licitacao' e devolve um DataFrame."""

    db = SessionLocal()

    try:
        query = db.query(ItemLicitacao).statement
        return pd.read_sql(query, engine)

    finally:
        db.close()


def get_dotacoes() -> pd.DataFrame:
    """Lê a tabela 'dotacoes' e devolve um DataFrame."""

    db = SessionLocal()

    try:
        query = db.query(Dotacao).statement
        return pd.read_sql(query, engine)

    finally:
        db.close()


def get_db() -> dict[str, pd.DataFrame]:
    """
    Lê as 3 tabelas do banco e devolve um dicionário com os DataFrames:

    {
        "empresas": DataFrame,
        "itens_licitacao": DataFrame,
        "dotacoes": DataFrame,
    }
    """

    return {
        "empresas": get_empresas(),
        "itens_licitacao": get_itens_licitacao(),
        "dotacoes": get_dotacoes(),
    }


def get_itens_com_empresa() -> pd.DataFrame:
    """
    Retorna os itens de licitação unidos com:

    - dados da empresa vencedora;
    - dados da dotação orçamentária.

    Útil para análises de porte, origem e natureza da despesa.
    """

    db = SessionLocal()

    try:
        query = (
            db.query(
                ItemLicitacao,
                Empresa,
                Dotacao,
            )
            .join(
                Empresa,
                ItemLicitacao.cnpj_vencedor == Empresa.cnpj,
            )
            .outerjoin(
                Dotacao,
                (
                    ItemLicitacao.codigo_municipio
                    == Dotacao.codigo_municipio
                )
                & (
                    ItemLicitacao.numero_licitacao
                    == Dotacao.numero_licitacao
                ),
            )
            .statement
        )

        return pd.read_sql(query, engine)

    finally:
        db.close()