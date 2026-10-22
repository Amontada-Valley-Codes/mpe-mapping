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


LIMITE_PERCENTUAL_DADOS_EM_BRANCO = 7.0


def calcular_percentual_dados_em_branco(registros):
    """
    Calcula o percentual de campos em branco (None ou string vazia) entre
    TODOS os campos de TODOS os registros de uma tabela já limpa.

    Regra de negócio: esse percentual não pode ultrapassar 7%.
    """
    if not registros:
        return 0.0

    total_campos = 0
    campos_em_branco = 0

    for registro in registros:
        for valor in registro.values():
            total_campos += 1
            if valor is None or valor == "":
                campos_em_branco += 1

    return round((campos_em_branco / total_campos) * 100, 2)


def validar_percentual_em_branco(itens_limpos, dotacoes_limpas, empresas_limpas):
    """
    Aplica calcular_percentual_dados_em_branco nas 3 tabelas e confere
    se cada uma respeita o limite de 7%.
    """
    percentuais = {
        "itens": calcular_percentual_dados_em_branco(itens_limpos),
        "dotacoes": calcular_percentual_dados_em_branco(dotacoes_limpas),
        "empresas": calcular_percentual_dados_em_branco(empresas_limpas),
    }

    dentro_do_limite = {
        tabela: percentual <= LIMITE_PERCENTUAL_DADOS_EM_BRANCO
        for tabela, percentual in percentuais.items()
    }

    return {
        "percentuais": percentuais,
        "dentro_do_limite": dentro_do_limite,
        "todas_dentro_do_limite": all(dentro_do_limite.values()),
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
        "dados_em_branco": validar_percentual_em_branco(itens_limpos, dotacoes_limpas, empresas_limpas),
    }

    # veredito: só está pronto se sobrou pelo menos 1 registro em cada tabela
    # E se nenhuma tabela ultrapassou o limite de 7% de dados em branco
    pronto_para_persistencia = (
        len(itens_limpos) > 0
        and len(dotacoes_limpas) > 0
        and len(empresas_limpas) > 0
        and relatorio["dados_em_branco"]["todas_dentro_do_limite"]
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

    print(f"\nDados em branco (limite: {LIMITE_PERCENTUAL_DADOS_EM_BRANCO}%):")
    for tabela, percentual in relatorio["dados_em_branco"]["percentuais"].items():
        dentro = relatorio["dados_em_branco"]["dentro_do_limite"][tabela]
        status = "OK" if dentro else "ACIMA DO LIMITE"
        print(f"  {tabela}: {percentual}% [{status}]")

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