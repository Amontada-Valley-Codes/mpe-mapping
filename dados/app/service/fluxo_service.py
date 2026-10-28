from app.service.fluxo_ingestao import fluxo_ingestao


def fluxo_service(codigo_municipio: str = "010", data_inicio: str = "20260101", data_fim: str = "20260131") -> dict:
    """Um município, ponta a ponta (coleta, limpeza, banco). Atalho para fluxo_ingestao."""
    return fluxo_ingestao(
        municipios=[codigo_municipio],
        data_inicial=data_inicio.replace("-", ""),
        data_final=data_fim.replace("-", ""),
        pausa_segundos=0,
    )
