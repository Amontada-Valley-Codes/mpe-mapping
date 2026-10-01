from pydantic import BaseModel


class AnaliseResponse(BaseModel):
    """
    Resposta da análise financeira de MPE, ME, EPP
    e demais empresas para um município e ano.
    """

    municipio_codigo: str
    ano: int

    valor_total: float
    valor_mpe: float
    valor_me: float
    valor_epp: float
    valor_outros: float

    percentual_valor_mpe: float
    percentual_valor_me: float
    percentual_valor_epp: float
    percentual_valor_demais: float