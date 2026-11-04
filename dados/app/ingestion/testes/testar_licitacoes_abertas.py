
import logging

from ingestion.pncp import (
    consultar_licitacoes_abertas_pncp,
    ErroConsultaPNCP,
)


logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(message)s",
)


CODIGO_MUNICIPIO_IBGE = "2300754"  # Amontada - CE
DATA_FINAL = "20261225"


def main():

    try:
        licitacoes = consultar_licitacoes_abertas_pncp(
            codigo_municipio_ibge=CODIGO_MUNICIPIO_IBGE,
            data_final=DATA_FINAL,
            tamanho_pagina=50,
        )

        print("\n========== RESULTADO ==========")

        print(f"Total de licitações: {len(licitacoes)}")

        if licitacoes:
            print("\nPrimeira licitação encontrada:")
            print(licitacoes[0])

        else:
            print("\nNenhuma licitação encontrada.")

    except ErroConsultaPNCP as erro:
        print(f"\nErro na consulta: {erro}")


if __name__ == "__main__":
    main()
