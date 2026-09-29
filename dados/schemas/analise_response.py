from pydantic import BaseModel


class AnaliseResponse(BaseModel):
    municipio_codigo: str
    ano: int
    total_empresas: int
    micro_empresas: int
    pequenas_empresas: int
    me_epp: int
    demais_empresas: int
    percentual_me: float
    percentual_epp: float
    percentual_me_epp: float
    valor_total: float
    valor_me: float
    valor_epp: float
    valor_me_epp: float
    valor_demais: float
    percentual_valor_me: float
    percentual_valor_epp: float
    percentual_valor_me_epp: float
    percentual_valor_demais: float