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
    Retorna itens_licitacao já unidos (JOIN) com os dados da empresa vencedora
    (porte, classificação MPE, município, etc). Útil para análises tipo
    'valor por porte' ou 'empresas por porte'.
    """
    db = SessionLocal()
    try:
        query = (
            db.query(ItemLicitacao, Empresa)
            .join(Empresa, ItemLicitacao.cnpj_vencedor == Empresa.cnpj)
            .statement
        )
        return pd.read_sql(query, engine)
    finally:
        db.close()


def get_dados_analise() -> pd.DataFrame:
    """
    Retorna um DataFrame único para as análises.

    Une:
        itens_licitacao
        empresas
        dotações (agregadas por licitação)
    """
    empresas = get_empresas()
    itens = get_itens_licitacao()
    dotacoes = get_dotacoes()

    # ============================================================
    # 1. ITENS + EMPRESAS
    # ============================================================
    df = itens.merge(
        empresas,
        left_on="cnpj_vencedor",
        right_on="cnpj",
        how="left",
    )

    # ============================================================
    # 2. DOTAÇÕES agregadas por licitação (evita duplicar itens)
    # ============================================================
    dotacoes_agg = (
        dotacoes
        .groupby(["codigo_municipio", "numero_licitacao"], as_index=False)
        .agg(
            valor_dotacao_total=("valor_dotacao", "sum"),
            qtd_dotacoes=("id_dotacao", "count"),
            exercicio_orcamento=("exercicio_orcamento", "max"),
            categorias_despesa=("categoria_despesa", lambda s: "; ".join(sorted(set(s.dropna())))),
        )
    )

    # ============================================================
    # 3. ITENS+EMPRESAS + DOTAÇÕES
    # ============================================================
    df = df.merge(
        dotacoes_agg,
        on=["codigo_municipio", "numero_licitacao"],
        how="left",
    )

    return df
