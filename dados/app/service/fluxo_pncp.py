"""
Carga do PNCP: consulta a API, limpa e grava em licitacoes_pncp.

O PNCP só aceita uma modalidade por consulta, então o fluxo consulta uma
de cada vez. Se uma modalidade falhar por comunicação, as outras seguem e
a falha aparece no resumo. Rodar de novo o mesmo período só atualiza.

Rodar (a partir de dados/):
    .venv/bin/python -m app.service.fluxo_pncp
"""
import logging
import time

from app.database.loader import salvar_licitacoes_pncp
from app.ingestion.pncp import (
    MODALIDADES_VALIDAS,
    ErroComunicacaoPNCP,
    ErroValidacaoPNCP,
    consultar_licitacoes_pncp,
)
from app.limpeza.limpar_pncp import limpar_licitacoes_pncp

logger = logging.getLogger(__name__)

# Entre uma modalidade e outra: em sequência, o PNCP começa a responder 429.
PAUSA_ENTRE_MODALIDADES = 10.0


def fluxo_pncp(
    data_inicial: str,
    data_final: str,
    modalidades: list[int] | None = None,
    uf: str | None = "CE",
    codigo_municipio_ibge: str | None = None,
    limite_paginas: int | None = None,
) -> dict:
    """
    Sem `modalidades`, consulta todas. Datas em AAAAMMDD, AAAA-MM-DD ou DD/MM/AAAA.
    Erros de parâmetro viram ValueError (a rota responde 400).
    """
    modalidades = modalidades or list(MODALIDADES_VALIDAS)

    brutas = []
    por_modalidade = {}
    falhas = {}

    for indice, modalidade in enumerate(modalidades):
        if indice:
            time.sleep(PAUSA_ENTRE_MODALIDADES)

        try:
            resultado = consultar_licitacoes_pncp(
                data_inicial=data_inicial,
                data_final=data_final,
                modalidade=modalidade,
                uf=uf,
                codigo_municipio_ibge=codigo_municipio_ibge,
                limite_paginas=limite_paginas,
            )
        except ErroValidacaoPNCP as erro:
            raise ValueError(str(erro)) from erro
        except ErroComunicacaoPNCP as erro:
            logger.error("PNCP falhou na modalidade %s: %s", modalidade, erro)
            falhas[modalidade] = str(erro)
            continue

        por_modalidade[modalidade] = len(resultado)
        brutas.extend(resultado)

    limpas, resumo_limpeza = limpar_licitacoes_pncp(brutas)
    resultado_gravacao = salvar_licitacoes_pncp(limpas)

    logger.info("PNCP: %d licitação(ões) gravada(s).", resultado_gravacao["gravadas"])

    return {
        "status": "parcial" if falhas else "concluido",
        "periodo": {"data_inicial": data_inicial, "data_final": data_final},
        "uf": uf,
        "codigo_municipio_ibge": codigo_municipio_ibge,
        "recebidas_por_modalidade": por_modalidade,
        "falhas_por_modalidade": falhas,
        "limpeza": resumo_limpeza,
        "gravadas": resultado_gravacao["gravadas"],
        "atualizadas": resultado_gravacao["atualizadas"],
        "amostra_atualizacoes": resultado_gravacao["amostra_atualizacoes"],
    }


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    print(fluxo_pncp("20260101", "20260930", codigo_municipio_ibge="2300754"))
