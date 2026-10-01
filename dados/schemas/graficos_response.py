from pydantic import BaseModel


class GraficoDado(BaseModel):
    """
    Representa um item dos dados de um gráfico.
    """

    categoria: str
    valor: float
    percentual: float


class GraficoPorteResponse(BaseModel):
    """
    Resposta do gráfico de porte das empresas.
    """

    municipio_codigo: str
    ano: int
    dados: list[GraficoDado]


class GraficoValorResponse(BaseModel):
    """
    Resposta dos gráficos que apresentam
    valores por categoria.
    """

    municipio_codigo: str
    ano: int
    dados: list[GraficoDado]


class GraficoOrigemResponse(BaseModel):
    """
    Resposta do gráfico de origem das empresas.
    """

    municipio_codigo: str
    ano: int
    dados: list[GraficoDado]


class GraficoNaturezaDespesaResponse(BaseModel):
    """
    Resposta do gráfico de natureza da despesa.
    """

    municipio_codigo: str
    ano: int
    dados: list[GraficoDado]