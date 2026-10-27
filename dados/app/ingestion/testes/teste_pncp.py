import logging

from app.ingestion.pncp import consultar_licitacoes_pncp, ErroConsultaPNCP

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")

try:
    licitacoes = consultar_licitacoes_pncp(
        data_inicial="01/01/2026",
        data_final="20/02/2026",
        modalidade=6,
        uf="CE",
        codigo_municipio_ibge="2300754",  # Amontada
        limite_paginas=1,  # só 1 página pra não sobrecarregar à toa
    )

    print(f"{len(licitacoes)} licitações encontradas.")

    for licitacao in licitacoes[:5]:
        print(licitacao["numeroControlePNCP"], "-", licitacao.get("objetoCompra"))

except ErroConsultaPNCP as erro:
    print(f"Falhou: {erro}")