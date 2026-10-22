from sqlalchemy.dialects.postgresql import insert as pg_insert

def upsert_bulk(session, model, rows: list[dict], pk_column: str):
    """
    Insere uma lista de dicts em massa numa tabela; se a linha já existir
    (conflito na chave primária), atualiza os campos em vez de dar erro.

    session:    a sessão do SQLAlchemy (ex: SessionLocal())
    model:      a classe do model (Empresa, ItemLicitacao, Dotacao)
    rows:       lista de dicionários com os dados (ex: data["empresas"])
    pk_column:  nome da coluna que é chave primária (ex: "cnpj")
    """
    if not rows:
        return

    # monta o INSERT com todas as linhas de uma vez (bulk)
    stmt = pg_insert(model).values(rows)

    # define quais colunas atualizar em caso de conflito
    # (todas, menos a própria chave primária)
    update_cols = {c.name: c for c in stmt.excluded if c.name != pk_column}

    # adiciona o ON CONFLICT ... DO UPDATE na query
    stmt = stmt.on_conflict_do_update(
        index_elements=[pk_column],
        set_=update_cols
    )

    session.execute(stmt)