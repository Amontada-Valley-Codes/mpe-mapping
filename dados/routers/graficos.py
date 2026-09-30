from fastapi import APIRouter, Query

from schemas.graficos_response import (
    GraficoPorteResponse,
    GraficoValorResponse,
)

from services.graficos_service import (
    obter_grafico_porte,
    obter_grafico_origem,
    obter_grafico_natureza_despesa,
)


router = APIRouter(
    prefix="/graficos",
    tags=["Gráficos"],
)


@router.get(
    "/porte",
    response_model=GraficoPorteResponse,
)
def consultar_grafico_porte(
    municipio_codigo: str = Query(..., min_length=1),
    ano: int = Query(..., ge=2000),
):
    return obter_grafico_porte(
        municipio_codigo=municipio_codigo,
        ano=ano,
    )


@router.get(
    "/origem",
    response_model=GraficoValorResponse,
)
def consultar_grafico_origem(
    municipio_codigo: str = Query(..., min_length=1),
    ano: int = Query(..., ge=2000),
):
    return obter_grafico_origem(
        municipio_codigo=municipio_codigo,
        ano=ano,
    )


@router.get(
    "/natureza-despesa",
    response_model=GraficoValorResponse,
)
def consultar_grafico_natureza_despesa(
    municipio_codigo: str = Query(..., min_length=1),
    ano: int = Query(..., ge=2000),
):
    return obter_grafico_natureza_despesa(
        municipio_codigo=municipio_codigo,
        ano=ano,
    )