"""Coleta uma amostra real para revisão, sem gravar no banco."""

import argparse
import calendar
import json
from datetime import datetime, timezone
from pathlib import Path

from app.ingestion.ingestao import buscar_dados
from app.limpeza.constantes import ELEMENTOS_DESPESA


def main():
    parser = argparse.ArgumentParser(
        description="Coleta um mês para validar a limpeza."
    )
    parser.add_argument("--municipio", default="004")
    parser.add_argument("--ano-orcamento", type=int, default=2025)
    parser.add_argument("--ano", type=int, required=True)
    parser.add_argument("--mes", type=int, required=True)
    argumentos = parser.parse_args()

    municipio = argumentos.municipio

    if (
        len(municipio) != 3
        or not municipio.isascii()
        or not municipio.isdigit()
    ):
        parser.error("O município deve conter três dígitos, como 004.")

    if not 2000 <= argumentos.ano <= 9999:
        parser.error("O ano deve estar entre 2000 e 9999.")

    if not 2000 <= argumentos.ano_orcamento <= 9999:
        parser.error("O ano do orçamento deve estar entre 2000 e 9999.")

    if not 1 <= argumentos.mes <= 12:
        parser.error("O mês deve estar entre 1 e 12.")

    referencia = f"{argumentos.ano:04d}{argumentos.mes:02d}"
    ultimo_dia = calendar.monthrange(
        argumentos.ano,
        argumentos.mes,
    )[1]

    data_inicio = f"{referencia}01"
    data_fim = f"{referencia}{ultimo_dia:02d}"

    print(
        f"Coletando município {municipio}, "
        f"orçamento {argumentos.ano_orcamento}, "
        f"referência documental {referencia}.",
        flush=True,
    )

    dados = buscar_dados(
        codigo_municipio=municipio,
        data_inicio=data_inicio,
        data_fim=data_fim,
        ano_orcamento=argumentos.ano_orcamento,
        elementos_despesa=list(ELEMENTOS_DESPESA),
        workers=1,
        workers_cnpj=2,
    )

    pasta_dados = Path(__file__).resolve().parents[2]
    pasta_cache = pasta_dados / "cache"
    pasta_cache.mkdir(parents=True, exist_ok=True)

    instante = datetime.now(timezone.utc).strftime(
        "%Y%m%d_%H%M%S_%f"
    )

    caminho = pasta_cache / (
        f"nova_ingestao_{municipio}_{referencia}_{instante}.json"
    )

    conteudo = {
        "parametros": {
            "codigo_municipio": municipio,
            "ano_orcamento": argumentos.ano_orcamento,
            "data_inicio": data_inicio,
            "data_fim": data_fim,
            "elementos_despesa": list(ELEMENTOS_DESPESA),
        },
        "dados": dados,
    }

    texto = json.dumps(
        conteudo,
        ensure_ascii=False,
        indent=2,
        allow_nan=False,
    )

    with caminho.open("x", encoding="utf-8") as arquivo:
        arquivo.write(texto)

    print("\nColeta concluída.")

    if isinstance(dados, dict):
        for nome, registros in dados.items():
            if isinstance(registros, list):
                print(f"{nome}: {len(registros)} registros")

        estornos = dados.get("estornos")
        if isinstance(estornos, list) and not estornos:
            print(
                "\nEsta amostra não trouxe estornos; "
                "ela não valida o cenário real de estorno."
            )

    print(f"\nArquivo salvo em: {caminho}")
    print("Nenhum dado foi gravado no banco.")


if __name__ == "__main__":
    main()