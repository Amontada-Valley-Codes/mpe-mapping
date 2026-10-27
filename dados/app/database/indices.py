"""
Cria os índices de consulta nas tabelas que já existem no banco.

`Base.metadata.create_all` só cria índices junto com tabelas novas; em um banco
que já tem dados ele não adiciona nada. Este script usa CREATE INDEX IF NOT EXISTS,
então pode rodar quantas vezes quiser (o deploy roda a cada vez).

    cd dados && .venv/bin/python -m app.database.indices
"""
from sqlalchemy import text

from app.database.db import engine
import app.models.model  # noqa: F401  (registra os models no Base)
from app.models.model import Dotacao, ItemLicitacao


def criar_indices() -> list[str]:
    criados = []
    with engine.begin() as conexao:
        for modelo in (ItemLicitacao, Dotacao):
            for indice in sorted(modelo.__table__.indexes, key=lambda i: i.name):
                colunas = ", ".join(coluna.name for coluna in indice.columns)
                existia = conexao.execute(
                    text("select 1 from pg_indexes where indexname = :nome"),
                    {"nome": indice.name},
                ).first()
                conexao.execute(
                    text(
                        f'CREATE INDEX IF NOT EXISTS "{indice.name}" '
                        f'ON "{modelo.__tablename__}" ({colunas})'
                    )
                )
                if not existia:
                    criados.append(indice.name)
        # Atualiza as estatísticas para o planner usar os índices logo.
        conexao.execute(text('ANALYZE "itens_licitacao"'))
        conexao.execute(text('ANALYZE "dotacoes"'))
    return criados


if __name__ == "__main__":
    novos = criar_indices()
    print("índices criados:" if novos else "índices já existiam.", ", ".join(novos))
