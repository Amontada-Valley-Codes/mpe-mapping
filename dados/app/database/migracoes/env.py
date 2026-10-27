"""Ambiente do Alembic. Usa o mesmo engine (e o mesmo .env) do serviço de dados."""
from alembic import context

from app.database.db import Base, engine
import app.models.model  # noqa: F401  (registra os models no Base)

target_metadata = Base.metadata


def _ignorar_views(objeto, nome, tipo, refletido, comparado):
    # vw_* e mv_* são criadas por SQL nas migrações; o autogenerate não deve mexer nelas.
    return not (tipo == "table" and nome.startswith(("vw_", "mv_")))


def executar_migracoes() -> None:
    conexao_existente = context.config.attributes.get("connection")
    if conexao_existente is not None:
        _configurar_e_rodar(conexao_existente)
        return
    with engine.connect() as conexao:
        _configurar_e_rodar(conexao)


def _configurar_e_rodar(conexao) -> None:
    context.configure(
        connection=conexao,
        target_metadata=target_metadata,
        include_object=_ignorar_views,
        compare_type=True,
    )
    with context.begin_transaction():
        context.run_migrations()


if context.is_offline_mode():
    raise RuntimeError("Modo offline não é suportado; rode com acesso ao banco.")
executar_migracoes()
