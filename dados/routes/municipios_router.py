import json

from fastapi import APIRouter


municipios_router = APIRouter()


@municipios_router.get("/municipios")
def listar_municipios():
    with open("municipios.json", "r", encoding="utf-8") as arquivo:
        return json.load(arquivo)