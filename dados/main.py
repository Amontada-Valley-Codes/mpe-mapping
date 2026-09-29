from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from database.db import Base, engine
from models.model import Empresa, ItemLicitacao, Dotacao
from routers.analise import router as analise_router
from routers.kpis import router as kpis_router
from routers.graficos import router as graficos_router


# Garante que os modelos sejam registrados no banco
Base.metadata.create_all(bind=engine)


app = FastAPI(
    title="Projeto MPE Mapping",
    description="API criada com FastAPI",
    version="1.0.0",
)


# ==============================
# CORS
# ==============================

origins = [
    "http://localhost:3000",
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

@app.get("/")
def home():
    return {"mensagem": "Olá, FastAPI!"}


# Rotas relacionadas à análise
app.include_router(analise_router)

# Rotas relacionadas aos KPIs
app.include_router(kpis_router)

# Rotas relacionadas aos gráficos
app.include_router(graficos_router)