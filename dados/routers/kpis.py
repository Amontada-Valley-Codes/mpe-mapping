from fastapi import APIRouter, Query

from schemas.kpis_response import KpisResponse
from services.kpis_service import obter_kpis


router = APIRouter(
    prefix="/kpis",
    tags=["KPIs"],
)


@router.get("", response_model=KpisResponse)
def consultar_kpis(
    municipio_codigo: str = Query(..., min_length=1),
    ano: int = Query(..., ge=2000),
):
    return obter_kpis(
        municipio_codigo=municipio_codigo,
        ano=ano,
    )