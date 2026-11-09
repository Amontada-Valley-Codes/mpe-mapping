from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.routes.analises import analises_router
from app.routes.comum import GUIA_API, TAGS
from app.routes.graficos import graficos_router, legado_router
from app.routes.ingestao_router import ingestao_router
from app.routes.kpis import kpis_router
from app.routes.pncp_router import pncp_router
from app.routes.referencias import referencias_router
from app.service.ingestao_automatica import ingestao_automatica_do_ambiente
from app.service.ingestao_automatica_pncp import ingestao_automatica_pncp_do_ambiente

# As tabelas são criadas e alteradas pelas migrações, não aqui:
#   cd dados && .venv/bin/python -m app.database.migrar


# Rodar (a partir de dados/): uvicorn app.main:app --reload --port 8000
# Porta 8000 = a que o backend usa em MPE_MAPPING_API_URL. O backend fica na 3001 e o frontend na 3000.

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Ligada só com DADOS_INGESTAO_AUTOMATICA=1 (ver .env.example e app/service/ingestao_automatica.py).
    automatica = ingestao_automatica_do_ambiente()
    if automatica:
        automatica.start()
    # Ligada só com DADOS_INGESTAO_AUTOMATICA_PNCP=1 (ver .env.example e
    # app/service/ingestao_automatica_pncp.py). Independente da ingestão automática do TCE.
    automatica_pncp = ingestao_automatica_pncp_do_ambiente()
    if automatica_pncp:
        automatica_pncp.start()
    # Guardadas aqui para a rota /apagar-banco-dados poder reiniciá-las do zero depois do TRUNCATE.
    app.state.ingestao_automatica = automatica
    app.state.ingestao_automatica_pncp = automatica_pncp
    yield
    if automatica:
        automatica.stop()
    if automatica_pncp:
        automatica_pncp.stop()


app = FastAPI(
    title="Projeto MPE Mapping",
    description=GUIA_API,
    version="2.0.0",
    openapi_tags=TAGS,
    lifespan=lifespan,
)


# ==============================
# CORS
# ==============================

origins = [
    "http://localhost:3000",
    # Depois adicione aqui a URL da Vercel:
    # "https://seu-projeto.vercel.app",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ==============================
# ROTAS
# ==============================

app.include_router(kpis_router)
app.include_router(analises_router)
app.include_router(graficos_router)
app.include_router(legado_router)
app.include_router(referencias_router)
app.include_router(ingestao_router)
app.include_router(pncp_router)

