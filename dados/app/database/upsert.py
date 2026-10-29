from sqlalchemy.dialects.postgresql import insert as pg_insert

def upsert_bulk(session, model, rows: list[dict], pk_column: str | list[str]):
    """
    Insere uma lista de dicts em massa numa tabela; se a linha já existir
    (conflito na chave primária), atualiza os campos em vez de dar erro.

    session:    a sessão do SQLAlchemy (ex: SessionLocal())
    model:      a classe do model (Empresa, ItemLicitacao, Dotacao)
    rows:       lista de dicionários com os dados (ex: data["empresas"])
    pk_column:  nome da coluna que é chave primária (ex: "cnpj"), ou a lista
                de colunas quando a chave é composta (ex: orgaos)
    """
    if not rows:
        return

    # monta o INSERT com todas as linhas de uma vez (bulk)
    stmt = pg_insert(model).values(rows)

    # define quais colunas atualizar em caso de conflito
    # (todas, menos a própria chave primária)
    chave = [pk_column] if isinstance(pk_column, str) else list(pk_column)
    # Só as colunas enviadas: uma coluna ausente no dict não apaga o valor gravado.
    enviadas = set(rows[0])
    update_cols = {c.name: c for c in stmt.excluded if c.name in enviadas and c.name not in chave}

    # adiciona o ON CONFLICT ... DO UPDATE na query
    if update_cols:
        stmt = stmt.on_conflict_do_update(index_elements=chave, set_=update_cols)
    else:
        stmt = stmt.on_conflict_do_nothing(index_elements=chave)

    session.execute(stmt)