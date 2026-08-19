from fastapi import FastAPI


# uvicorn main:app --reload

app = FastAPI(
    title="Minha Primeira API",
    description="API criada com FastAPI",
    version="1.0.0"
)

@app.get("/")
def home():
    return {"mensagem": "Olá, FastAPI!"}

