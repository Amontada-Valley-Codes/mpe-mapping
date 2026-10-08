from fastapi import APIRouter

from .analise_router import analise_router
from .graficos_router import graficos_router
from .municipios_router import municipios_router


dashboard_router = APIRouter()


dashboard_router.include_router(analise_router)
dashboard_router.include_router(graficos_router)
dashboard_router.include_router(municipios_router)