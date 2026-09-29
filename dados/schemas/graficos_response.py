from pydantic import BaseModel


class GraficoPorteItem(BaseModel):
    categoria: str
    quantidade: int
    percentual: float


class GraficoPorteResponse(BaseModel):
    municipio_codigo: str
    ano: int
    dados: list[GraficoPorteItem]