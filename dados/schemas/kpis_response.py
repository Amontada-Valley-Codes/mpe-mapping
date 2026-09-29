from typing import Optional

from pydantic import BaseModel


class KpisResponse(BaseModel):
    municipio_codigo: str
    ano: int

    valor_total_empenhado: Optional[float] = None

    participacao_mpe: float
    participacao_me: float
    participacao_epp: float
    participacao_outros: float