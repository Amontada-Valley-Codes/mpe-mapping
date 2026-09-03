"""
Preparação dos dados limpos e validados para persistência no Supabase.

Etapas aplicadas:
    1. Padronizar nomes das colunas (snake_case, sem ambiguidade)
    2. Definir tipos dos campos (tudo serializável em JSON/SQL: str, float, int, bool)
    3. Garantir chaves/identificadores (id sintético por tabela)
    4. Garantir ausência de duplicidades (reaproveita a deduplicação já feita
       em limpar_itens/limpar_dotacoes/limpar_empresas)
    5. Gerar os dados finais que serão enviados ao Supabase
"""


def preparar_itens_para_banco(itens_validados):
    """
    Recebe os itens já validados (saída de relacionamentos.py) e monta
    os registros finais para a tabela `itens_licitacao` do Supabase.

    A chave primária é o par (numero_licitacao, numero_sequencial_item),
    então geramos um id sintético concatenando os dois.
    """
    registros = []

    for item in itens_validados:
        item_id = f"{item['numero_licitacao']}-{item['numero_sequencial_item']}"

        registros.append(
            {
                "id_item": item_id,
                "codigo_municipio": item["codigo_municipio"],
                "numero_licitacao": item["numero_licitacao"],
                "numero_sequencial_item": int(item["numero_sequencial_item"]),
                "data_licitacao": item["data_licitacao"].isoformat(),  # date -> string ISO
                "descricao_item": item["descricao_item"],
                "unidade_medida": item["unidade_medida"],
                "quantidade": item["quantidade"],
                "valor_unitario": item["valor_unitario"],
                "valor_vencedor": item["valor_vencedor"],
                "cnpj_vencedor": item["cnpj_vencedor"],
                "tem_dotacao_vinculada": bool(item["tem_dotacao_vinculada"]),
                "tem_empresa_vinculada": bool(item["tem_empresa_vinculada"]),
            }
        )

    return registros


def preparar_dotacoes_para_banco(dotacoes_limpas):
    """
    Recebe as dotações já limpas e monta os registros finais para a
    tabela `dotacoes` do Supabase.

    Uma mesma licitação pode ter várias dotações legítimas com o mesmo
    elemento de despesa (fontes de recurso diferentes, por exemplo), então
    o id é licitação + elemento + um contador sequencial, garantindo que
    nunca colida mesmo nesse caso.
    """
    registros = []
    contador_por_chave = {}

    for dotacao in dotacoes_limpas:
        chave_base = f"{dotacao['numero_licitacao']}-{dotacao['codigo_elemento_despesa']}"
        contador_por_chave[chave_base] = contador_por_chave.get(chave_base, 0) + 1
        dotacao_id = f"{chave_base}-{contador_por_chave[chave_base]}"

        registros.append(
            {
                "id_dotacao": dotacao_id,
                "codigo_municipio": dotacao["codigo_municipio"],
                "numero_licitacao": dotacao["numero_licitacao"],  # FK -> itens_licitacao
                "exercicio_orcamento": int(dotacao["exercicio_orcamento"]),
                "codigo_elemento_despesa": dotacao["codigo_elemento_despesa"],
                "elemento_despesa": dotacao["elemento_despesa"],
                "categoria_despesa": dotacao["categoria_despesa"],
                "valor_dotacao": dotacao["valor_dotacao"],
            }
        )

    return registros


def preparar_empresas_para_banco(empresas_limpas):
    """
    Recebe as empresas já limpas e monta os registros finais para a
    tabela `empresas` do Supabase.

    A chave primária é o próprio CNPJ (já validado e único).
    """
    registros = []

    for empresa in empresas_limpas:
        registros.append(
            {
                "cnpj": empresa["cnpj"],  # chave primária
                "razao_social": empresa["razao_social"],
                "nome_fantasia": empresa["nome_fantasia"],
                "situacao_cadastral": empresa["situacao_cadastral"],
                "municipio": empresa["municipio"],
                "uf": empresa["uf"],
                "natureza_juridica": empresa["natureza_juridica"],
                "cnae_principal": empresa["cnae_principal"],
                "porte_empresa": empresa["porte_empresa"],
                "classificacao_mpe": empresa["classificacao_mpe"],
            }
        )

    return registros


def preparar_dados_para_banco(itens_validados, dotacoes_limpas, empresas_limpas):
    """
    Junta a preparação das 3 tabelas em um único dict,
    pronto para ser enviado ao Supabase (uma chave por tabela).
    """
    return {
        "itens_licitacao": preparar_itens_para_banco(itens_validados),
        "dotacoes": preparar_dotacoes_para_banco(dotacoes_limpas),
        "empresas": preparar_empresas_para_banco(empresas_limpas),
    }


if __name__ == "__main__":
    # teste rápido e isolado, com dados já limpos/validados de exemplo
    from datetime import date

    itens_exemplo = [
        {
            "codigo_municipio": "010",
            "numero_licitacao": "080101202502",
            "numero_sequencial_item": 9,
            "data_licitacao": date(2026, 1, 8),
            "descricao_item": "PRESTAÇÃO DE SERVIÇOS",
            "unidade_medida": "SERVIÇO",
            "quantidade": 1.0,
            "valor_unitario": 95000.0,
            "valor_vencedor": 95000.0,
            "cnpj_vencedor": "57685527000114",
            "tem_dotacao_vinculada": True,
            "tem_empresa_vinculada": True,
        }
    ]

    dotacoes_exemplo = [
        {
            "codigo_municipio": "010",
            "numero_licitacao": "080101202502",
            "exercicio_orcamento": 2026,
            "codigo_elemento_despesa": "33903900",
            "elemento_despesa": "39",
            "categoria_despesa": "Outros Serviços de Terceiros - PJ",
            "valor_dotacao": 95000.0,
        }
    ]

    empresas_exemplo = [
        {
            "cnpj": "57685527000114",
            "razao_social": "DIVINA PROVIDENCIA PROMOCOES DE EVENTOS LTDA",
            "nome_fantasia": None,
            "situacao_cadastral": "ATIVA",
            "municipio": "ITABAIANINHA",
            "uf": "SE",
            "natureza_juridica": "Sociedade Empresária Limitada",
            "cnae_principal": "9001902",
            "porte_empresa": "EPP",
            "classificacao_mpe": "MPE",
        }
    ]

    resultado = preparar_dados_para_banco(itens_exemplo, dotacoes_exemplo, empresas_exemplo)

    for tabela, registros in resultado.items():
        print(f"\nTabela: {tabela} ({len(registros)} registro(s))")
        for registro in registros:
            print(registro)