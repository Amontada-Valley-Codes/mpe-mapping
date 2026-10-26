"""
Testes de banco. Precisam de um Postgres descartável em TEST_DATABASE_URL;
sem ela, são pulados. O schema public desse banco é APAGADO a cada sessão.

    cd dados && TEST_DATABASE_URL=postgresql://usuario@localhost:5432/mpe_teste .venv/bin/python -m pytest tests -q
"""
import os

import pytest

URL_TESTE = os.getenv("TEST_DATABASE_URL")
if URL_TESTE:
    # db.py lê DADOS_DATABASE_URL na importação: aponta para o banco de teste antes de tudo.
    os.environ["DADOS_DATABASE_URL"] = URL_TESTE
    os.environ.pop("DADOS_DATABASE_URL_LEITURA", None)
    os.environ["DADOS_ENV_FILE"] = os.devnull


def pytest_collection_modifyitems(config, items):
    if URL_TESTE:
        return
    pular = pytest.mark.skip(reason="TEST_DATABASE_URL não definida")
    for item in items:
        item.add_marker(pular)


def recriar_schema():
    from sqlalchemy import text

    from app.database.db import engine

    engine.dispose()
    with engine.begin() as conexao:
        conexao.execute(text("DROP SCHEMA public CASCADE"))
        conexao.execute(text("CREATE SCHEMA public"))


TABELAS_DE_DADOS = (
    "estornos", "pagamentos", "empenhos", "unidades_orcamentarias", "orgaos",
    "pendencias_cadastrais", "relatorios_limpeza", "controle_ingestao",
    "itens_licitacao", "dotacoes", "empresas",
)


@pytest.fixture(scope="session")
def banco_migrado():
    from app.database.migrar import atualizar_banco

    recriar_schema()
    atualizar_banco()
    return True


@pytest.fixture
def banco(banco_migrado):
    """Banco com as migrações aplicadas e as tabelas de dados vazias."""
    from sqlalchemy import text

    from app.database.db import engine

    with engine.begin() as conexao:
        conexao.execute(text(f"TRUNCATE {', '.join(TABELAS_DE_DADOS)} RESTART IDENTITY CASCADE"))
        conexao.execute(text("REFRESH MATERIALIZED VIEW mv_despesa_mensal"))
        conexao.execute(text("REFRESH MATERIALIZED VIEW mv_fornecedor_ano"))
    return engine
