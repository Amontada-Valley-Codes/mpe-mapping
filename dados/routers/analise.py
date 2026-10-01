from fastapi import APIRouter, Query

from schemas.analise_response import AnaliseResponse
from services.analise_service import obter_analise


router = APIRouter(
    prefix="/analise",
    tags=["Análise"],
)


@router.get(
    "",
    response_model=AnaliseResponse
)
def consultar_analise(
    municipio_codigo: str = Query(
        ...,
        min_length=1,
        description="Código do município"
    ),
    ano: int = Query(
        ...,
        ge=2000,
        le=2100,
        description="Ano do exercício"
    ),
):
    """
    Retorna a análise financeira de um município
    para um único exercício.
    """

    return obter_analise(
        municipio_codigo=municipio_codigo,
        ano=ano,
    )