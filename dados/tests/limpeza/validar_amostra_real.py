"""Valida uma coleta salva, sem rede e sem conexão com o banco."""

import argparse
import json
from datetime import datetime, timezone
from decimal import Decimal
from pathlib import Path

from app.limpeza.dependencias import _processar
from app.limpeza.preparar_banco import preparar_dados_para_banco


def main():
    """Confere a limpeza e a preparação de um arquivo real."""
    parser = argparse.ArgumentParser(
        description="Validação offline de uma coleta real"
    )

    parser.add_argument(
        "--arquivo",
        required=True,
        help="Arquivo JSON com parametros e dados",
    )

    argumentos = parser.parse_args()
    caminho = Path(argumentos.arquivo)

    with caminho.open(encoding="utf-8-sig") as arquivo:
        conteudo = json.load(
            arquivo,
            parse_float=Decimal,
        )

    # Uso interno de diagnóstico. Não entrega dados à análise.
    limpos, relatorio = _processar(
        conteudo["dados"],
        conteudo["parametros"],
    )

    preparacao_ok = False

    if relatorio["aprovado_na_limpeza"]:
        try:
            preparados = preparar_dados_para_banco(
                limpos
            )

            relatorio["verificacao_preparacao"] = {
                "aprovada": True,
                "contagens": {
                    tabela: len(registros)
                    for tabela, registros
                    in preparados.items()
                },
            }

            preparacao_ok = True

        except (ValueError, TypeError) as erro:
            relatorio["verificacao_preparacao"] = {
                "aprovada": False,
                "erro": str(erro),
            }

    else:
        relatorio["verificacao_preparacao"] = {
            "aprovada": False,
            "motivo": "Lote reprovado na limpeza",
        }

    # Não houve validação ou gravação no PostgreSQL.
    relatorio["pronto_para_persistencia"] = False

    instante = datetime.now(timezone.utc).strftime(
        "%Y%m%d_%H%M%S_%f"
    )

    destino = caminho.with_name(
        f"validacao_{caminho.stem}_{instante}.json"
    )

    texto = json.dumps(
        relatorio,
        ensure_ascii=False,
        indent=2,
        allow_nan=False,
    )

    with destino.open("x", encoding="utf-8") as arquivo:
        arquivo.write(texto)

    print(
        "Aprovado na limpeza:",
        relatorio["aprovado_na_limpeza"],
    )

    print(
        "Preparação aprovada:",
        preparacao_ok,
    )

    print(
        "\nContagens limpas:",
        relatorio.get("contagens_limpas"),
    )

    print(
        "\nTotais:",
        relatorio.get("totais"),
    )

    print(
        "\nRelacionamentos:",
        relatorio.get("relacionamentos"),
    )

    print(
        "\nEventos:",
        relatorio.get("eventos"),
    )

    print(f"\nRelatório salvo em: {destino}")
    print("Nenhuma API foi consultada.")
    print("Nenhum dado foi gravado no banco.")

    aprovado = (
        relatorio["aprovado_na_limpeza"]
        and preparacao_ok
    )

    raise SystemExit(
        0 if aprovado else 1
    )


if __name__ == "__main__":
    main()