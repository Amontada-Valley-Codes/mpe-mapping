from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.routes.apresentacao import dashboard_router
from app.routes.ingestao_router import ingestao_router
from app.database.db import Base, engine
import app.models.model   # garante que sejam registrados no Base.metadata

Base.metadata.create_all(bind=engine)


# uvicorn app.main:app --reload --port 8001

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

app.include_router(dashboard_router)
app.include_router(ingestao_router)

