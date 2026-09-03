"""
Validação final dos dados limpos, antes de enviar ao Supabase.

Conferências feitas:
    1. Quantidade de registros antes/depois da limpeza (itens, dotações, empresas)
    2. Quantidade de empresas
    3. Quantidade de MPE e não MPE
    4. Quantidade de itens por ano
    5. Valores totais (itens e dotações)
    6. Distribuição das 7 despesas
    7. Veredito final: dados prontos para persistência ou não
"""

from collections import Counter


def contar_itens_por_ano(itens_limpos):
    """Agrupa a quantidade de itens por ano da licitação."""
    contagem = Counter()

    for item in itens_limpos:
        ano = item["data_licitacao"].year
        contagem[ano] += 1

    return dict(sorted(contagem.items()))


def contar_mpe(empresas_limpas):
    """Conta quantas empresas caem em cada classificação MPE."""
    return dict(Counter(empresa["classificacao_mpe"] for empresa in empresas_limpas))


def contar_distribuicao_despesas(dotacoes_limpas):
    """Conta quantas dotações caem em cada categoria de despesa."""
    return dict(Counter(dotacao["categoria_despesa"] for dotacao in dotacoes_limpas))


def somar_valores(itens_limpos, dotacoes_limpas):
    """Soma o valor total dos itens (valor_vencedor) e das dotações."""
    total_itens = sum(item["valor_vencedor"] for item in itens_limpos)
    total_dotacoes = sum(dotacao["valor_dotacao"] for dotacao in dotacoes_limpas)

    return {
        "total_itens": round(total_itens, 2),
        "total_dotacoes": round(total_dotacoes, 2),
    }


def validar_dados_finais(
    itens_brutos,
    itens_limpos,
    dotacoes_brutas,
    dotacoes_limpas,
    empresas_brutas,
    empresas_limpas,
):
    """
    Monta o relatório final de validação, comparando dados brutos (da
    ingestão) com os dados já limpos, e conferindo as regras de negócio.

    Retorna um dict com todas as conferências e um veredito final:
    dados prontos para persistência (True) ou não (False).
    """
    relatorio = {
        "contagem_registros": {
            "itens": {"antes": len(itens_brutos), "depois": len(itens_limpos)},
            "dotacoes": {"antes": len(dotacoes_brutas), "depois": len(dotacoes_limpas)},
            "empresas": {"antes": len(empresas_brutas), "depois": len(empresas_limpas)},
        },
        "quantidade_empresas": len(empresas_limpas),
        "classificacao_mpe": contar_mpe(empresas_limpas),
        "itens_por_ano": contar_itens_por_ano(itens_limpos),
        "valores_totais": somar_valores(itens_limpos, dotacoes_limpas),
        "distribuicao_despesas": contar_distribuicao_despesas(dotacoes_limpas),
    }

    # veredito: só está pronto se sobrou pelo menos 1 registro em cada tabela
    pronto_para_persistencia = (
        len(itens_limpos) > 0 and len(dotacoes_limpas) > 0 and len(empresas_limpas) > 0
    )

    relatorio["pronto_para_persistencia"] = pronto_para_persistencia

    return relatorio


def imprimir_relatorio(relatorio):
    """Imprime o relatório de forma legível no terminal."""
    print("=" * 70)
    print("RELATÓRIO DE VALIDAÇÃO FINAL")
    print("=" * 70)

    print("\nContagem de registros (antes -> depois da limpeza):")
    for tabela, contagem in relatorio["contagem_registros"].items():
        print(f"  {tabela}: {contagem['antes']} -> {contagem['depois']}")

    print(f"\nQuantidade de empresas: {relatorio['quantidade_empresas']}")

    print("\nClassificação MPE:")
    for classificacao, quantidade in relatorio["classificacao_mpe"].items():
        print(f"  {classificacao}: {quantidade}")

    print("\nItens por ano:")
    for ano, quantidade in relatorio["itens_por_ano"].items():
        print(f"  {ano}: {quantidade}")

    print("\nValores totais:")
    for chave, valor in relatorio["valores_totais"].items():
        print(f"  {chave}: R$ {valor:,.2f}")

    print("\nDistribuição das despesas:")
    for categoria, quantidade in relatorio["distribuicao_despesas"].items():
        print(f"  {categoria}: {quantidade}")

    print(f"\nPronto para persistência: {relatorio['pronto_para_persistencia']}")


if __name__ == "__main__":
    # teste rápido e isolado com dados de exemplo (brutos + limpos)
    from datetime import date

    itens_brutos_exemplo = [{}, {}, {}]  # simula 3 itens recebidos da ingestão

    itens_limpos_exemplo = [
        {"data_licitacao": date(2026, 1, 8), "valor_vencedor": 95000.0},
        {"data_licitacao": date(2025, 12, 20), "valor_vencedor": 500.0},
    ]

    dotacoes_brutas_exemplo = [{}, {}, {}]

    dotacoes_limpas_exemplo = [
        {"categoria_despesa": "Outros Serviços de Terceiros - PJ", "valor_dotacao": 95000.0},
        {"categoria_despesa": "Equipamentos e Material Permanente", "valor_dotacao": 12000.0},
    ]

    empresas_brutas_exemplo = [{}, {}]

    empresas_limpas_exemplo = [
        {"classificacao_mpe": "MPE"},
        {"classificacao_mpe": "NÃO MPE"},
    ]

    relatorio = validar_dados_finais(
        itens_brutos_exemplo,
        itens_limpos_exemplo,
        dotacoes_brutas_exemplo,
        dotacoes_limpas_exemplo,
        empresas_brutas_exemplo,
        empresas_limpas_exemplo,
    )

    imprimir_relatorio(relatorio)