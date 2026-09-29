from fastapi import APIRouter, Query

from schemas.analise_response import AnaliseResponse
from services.analise_service import obter_analise


router = APIRouter(
    prefix="/analise",
    tags=["Análise"],
)


@router.get("", response_model=AnaliseResponse)
def consultar_analise(
    municipio_codigo: str = Query(..., min_length=1),
    ano: int = Query(..., ge=2000),
):
    return obter_analise(
        municipio_codigo=municipio_codigo,
        ano=ano,
    )