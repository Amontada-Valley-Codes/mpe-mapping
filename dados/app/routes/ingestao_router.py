from fastapi import APIRouter, HTTPException, Query

from app.service.fluxo_ingestao import fluxo_ingestao


ingestao_router = APIRouter(
    prefix="/ingestao",
    tags=["Ingestão"],
)


@ingestao_router.post("")
def iniciar_ingestao(
    codigo_municipio: list[str] | None = Query(default=None),
    data_inicio: str = "20260101",
    data_fim: str = "20260131",
):
    try:
        return fluxo_ingestao(
            municipios=codigo_municipio,
            data_inicial=data_inicio,
            data_final=data_fim,
        )

    except ValueError as erro:
        raise HTTPException(
            status_code=400,
            detail=str(erro),
        ) from erro

    except Exception:
        raise HTTPException(
            status_code=500,
            detail="Erro interno durante a execução da ingestão.",
        ) from None