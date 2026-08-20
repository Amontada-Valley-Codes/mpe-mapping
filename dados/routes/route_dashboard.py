from fastapi import APIRouter
from fastapi.responses import JSONResponse

from database.get_db import get_db
from analise.analise import analisar_me_epp
from graficos.grafico import (
    grafico_empresas_por_porte,
    grafico_valor_por_porte
)

import json


df = get_db()

dashboard_router = APIRouter()


@dashboard_router.get("/analise")
def analise(
    municipio_codigo: str | None = None,
    ano_inicio: int | None = None,
    ano_fim: int | None = None
):

    dados = analisar_me_epp(
        df,
        municipio_codigo,
        ano_inicio,
        ano_fim
    )

    return dados


@dashboard_router.get("/municipios")
def listar_municipios():

    with open("municipios.json", "r", encoding="utf-8") as arquivo:
        municipios = json.load(arquivo)

    return municipios


@dashboard_router.get("/graficos_coluna")
def graficos_coluna(
    municipio_codigo: str | None = None,
    data_inicio: str | None = None,
    data_fim: str | None = None
):

    analise = analisar_me_epp(
        df,
        municipio_codigo,
        data_inicio,
        data_fim
    )

    fig = grafico_valor_por_porte(analise)

    return JSONResponse(
            content=json.loads(fig.to_json())
        )


@dashboard_router.get("/graficos_pizza")
def graficos_pizza(
    municipio_codigo: str | None = None,
    data_inicio: str | None = None,
    data_fim: str | None = None
):

    analise = analisar_me_epp(
        df,
        municipio_codigo,
        data_inicio,
        data_fim
    )

    fig = grafico_empresas_por_porte(analise)

    return JSONResponse(
            content=json.loads(fig.to_json())
        )