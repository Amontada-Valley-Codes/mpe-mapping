from pydantic import BaseModel, Field


class FiltroConsulta(BaseModel):
    """
    Filtros oficiais usados nas consultas da API.
    """

    municipio_codigo: str = Field(
        ...,
        min_length=1,
        description="Código do município",
    )

    ano: int = Field(
        ...,
        ge=2000,
        description="Exercício da consulta",
    )