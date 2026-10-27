import os
from pathlib import Path

from dotenv import load_dotenv
from sqlalchemy import create_engine
from sqlalchemy.engine import make_url
from sqlalchemy.orm import sessionmaker, declarative_base

# Carrega SÓ o .env do serviço de dados (dados/.env), ou o arquivo apontado por DADOS_ENV_FILE
# (o deploy usa .env.dados). Não procura em pastas acima: o backend e a raiz têm outros .env
# com outros bancos e segredos. Variáveis já definidas no ambiente (systemd) têm prioridade.
_DADOS_DIR = Path(__file__).resolve().parents[2]
load_dotenv(os.getenv("DADOS_ENV_FILE") or _DADOS_DIR / ".env")

# A chave tem o prefixo DADOS_ de propósito: DATABASE_URL é do backend (Prisma) e às vezes fica
# exportada no terminal; se o dados também a lesse, ela passaria por cima do .env sem aviso.
DATABASE_URL = os.getenv("DADOS_DATABASE_URL")

if not DATABASE_URL:
    _antiga = " (achei DATABASE_URL, que é do backend: renomeie para DADOS_DATABASE_URL)" if os.getenv("DATABASE_URL") else ""
    raise ValueError(
        "DADOS_DATABASE_URL não encontrada. Verifique se o arquivo .env do dados existe e está preenchido" + _antiga + "."
    )

# A URL pode vir copiada de uma do Prisma, que aceita "?pgbouncer=true".
# O psycopg2 não conhece essa opção e recusa a conexão, então ela é removida aqui.
_url = make_url(DATABASE_URL.strip().strip('"').strip("'"))
_url = _url.difference_update_query(["pgbouncer", "connection_limit", "pool_timeout", "schema"])

# engine: é o que sabe "falar" com o Postgres
engine = create_engine(_url)

# Leitura (análise, gráficos, KPIs). DADOS_DATABASE_URL_LEITURA é opcional: aponta para um
# usuário só de leitura (ver database/sql/permissoes.sql). Sem ela, usa o mesmo engine.
_url_leitura = os.getenv("DADOS_DATABASE_URL_LEITURA")
if _url_leitura:
    engine_leitura = create_engine(
        make_url(_url_leitura.strip().strip('"').strip("'")).difference_update_query(
            ["pgbouncer", "connection_limit", "pool_timeout", "schema"]
        )
    )
else:
    engine_leitura = engine

# Session: cada vez que formos gravar/ler algo no banco, abrimos uma sessão
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

# Base: todos os nossos models vão herdar dela
Base = declarative_base()

#Abre uma sessão com o banco e garante que ela é fechada no final.
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


# Aplica as migrações pendentes (Alembic). Substitui o antigo create_all,
# que não alterava tabelas que já existiam.
def init_db():
    from app.database.migrar import atualizar_banco

    atualizar_banco()
