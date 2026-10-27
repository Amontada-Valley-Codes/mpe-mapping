"""Atualização das views materializadas (mv_despesa_mensal, mv_fornecedor_ano)."""
from sqlalchemy import text

from app.database.db import engine

VIEWS_MATERIALIZADAS = ("mv_despesa_mensal", "mv_fornecedor_ano")


def atualizar_agregados(conexao=None) -> None:
    """
    Recalcula os agregados a partir da vw_fato_despesa. Chame depois de cada
    carga (ou de um lote de meses). CONCURRENTLY deixa as telas lendo a versão
    anterior enquanto o refresh roda.
    """
    if conexao is None:
        with engine.begin() as nova:
            _atualizar(nova)
    else:
        _atualizar(conexao)


def _atualizar(conexao) -> None:
    for view in VIEWS_MATERIALIZADAS:
        conexao.execute(text(f"REFRESH MATERIALIZED VIEW CONCURRENTLY {view}"))
        conexao.execute(text(f"ANALYZE {view}"))


if __name__ == "__main__":
    atualizar_agregados()
    print("agregados atualizados.")
