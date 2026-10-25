import json

from ingestion.ingestao import buscar_dados


def main():
    dados = buscar_dados(
        codigo_municipio='004',
        ano_orcamento=2025,
        data_inicio='20250101',
        data_fim='20260930',
        workers=1,
        workers_cnpj=2,
        elementos_despesa=['39', '30', '51', '52', '32', '40', '35'],
    )

    exemplos = {
        nome: valor[:1]
        for nome, valor in dados.items()
    }

    print(json.dumps(exemplos, ensure_ascii=False, indent=2, default=str))


if __name__ == '__main__':
    main()