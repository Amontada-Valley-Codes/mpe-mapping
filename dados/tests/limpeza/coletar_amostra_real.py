"""Coleta dados reais para revisão, sem gravar no banco."""

import json
from datetime import datetime, timezone
from pathlib import Path

from app.ingestion.ingestao import buscar_dados
from app.limpeza.constantes import ELEMENTOS_DESPESA


def main():
    """Coleta um mês e salva o retorno em um arquivo separado."""
    municipio = "004"  # Acaraú, exemplo utilizado no documento.
    ano_orcamento = 2025
    data_inicio = "20250101"
    data_fim = "20250131"

    print(
        "Coletando Acaraú, orçamento 2025, "
        "referência documental janeiro/2025.",
        flush=True,
    )

    dados = buscar_dados(
        codigo_municipio=municipio,
        data_inicio=data_inicio,
        data_fim=data_fim,
        ano_orcamento=ano_orcamento,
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
        f"nova_ingestao_004_202501_{instante}.json"
    )

    conteudo = {
        "parametros": {
            "codigo_municipio": municipio,
            "ano_orcamento": ano_orcamento,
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

    for nome, registros in dados.items():
        if isinstance(registros, list):
            print(f"{nome}: {len(registros)} registros")

    print(f"\nArquivo salvo em: {caminho}")
    print("Nenhum dado foi gravado no banco.")


if __name__ == "__main__":
    main()