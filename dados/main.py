from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from routes.route_dashboard import dashboard_router


# uvicorn main:app --reload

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

@app.get("/")
def home():
    return {"mensagem": "Olá, FastAPI!"}


app.include_router(dashboard_router)