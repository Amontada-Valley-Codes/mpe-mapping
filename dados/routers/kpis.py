# ============================================================
# ROTAS DE KPIs
# ============================================================
#
# Este arquivo cria o endpoint:
#
# GET /kpis
#
# Ele recebe o município e o ano e chama o service.
#
# ============================================================


from fastapi import APIRouter, Query

from schemas.kpis_response import KpisResponse
# Schema que define o formato da resposta dos KPIs.


from services.kpis_service import obter_kpis
# Importa a função que executa a lógica dos KPIs.


# ============================================================
# CRIAÇÃO DO ROUTER
# ============================================================

router = APIRouter(
    prefix="/kpis",
    tags=["KPIs"],
)


# ============================================================
# ENDPOINT GET /kpis
# ============================================================

@router.get(
    "",
    response_model=KpisResponse,
)
def buscar_kpis(
    municipio_codigo: str = Query(
        ...,
        min_length=1,
        description="Código do município",
    ),

    ano: int = Query(
        ...,
        ge=2000,
        le=2100,
        description="Ano da análise",
    ),
):
    """
    Retorna os KPIs de participação de MPE
    nas compras públicas.
    """

    # Chama o service passando os dados recebidos
    # pela URL.

    return obter_kpis(
        municipio_codigo=municipio_codigo,
        ano=ano,
    )
