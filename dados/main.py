from fastapi import FastAPI


# uvicorn main:app --reload

app = FastAPI(
    title="Projeto MPE Mapping",
    description="API criada com FastAPI",
    version="1.0.0"
)

@app.get("/")
def home():
    return {"mensagem": "Olá, FastAPI!"}


# app = FastAPI(lifespan=lifespan)

from routes.route_dashboard import dashboard_router

app.include_router(dashboard_router)