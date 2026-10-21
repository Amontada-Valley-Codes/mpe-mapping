"""
Análise dos dados recebidos da ingestão (itens, dotações, empresas).

Objetivo:
    1. Identificar campos úteis e campos descartáveis
    2. Definir a estrutura final dos dados

Este módulo documenta em código a decisão tomada sobre cada campo.
As funções de limpeza (limpar_itens.py, limpar_dotacoes.py, limpar_empresas.py)
seguem exatamente essa decisão.
"""


# Campos que serão mantidos na estrutura final, por dataset.
# Motivo de cada descarte está comentado ao lado.
CAMPOS_ITENS = {
    "uteis": [
        "codigo_municipio",
        "data_realizacao_licitacao",
        "numero_licitacao",
        "numero_sequencial_item_licitacao",
        "numero_documento_negociante",
        "descricao_item_licitacao",
        "valor_vencedor_item_licitacao",
        "codigo_tipo_negociante",
        "descricao_unidade_item_licitacao",
        "numero_quantidade_item_licitacao",
        "valor_unitario_item_licitacao",
    ],
    "descartaveis": [
        "data_referencia_doc",  # redundante com data_realizacao_licitacao
    ],
}

CAMPOS_DOTACOES = {
    "uteis": [
        "codigo_municipio",
        "numero_licitacao",
        "exercicio_orcamento",
        "codigo_elemento_despesa",
        "valor_dotacao_doc",
    ],
    "descartaveis": [
        "data_realizacao_licitacao",  # já vem do item
        "data_referencia_doc",  # redundante
        "codigo_orgao",  # detalhamento orçamentário fora do escopo dos indicadores
        "codigo_funcao",
        "codigo_subfuncao",
        "codigo_programa",
        "codigo_projeto_atividade",
        "numero_projeto_atividade",
        "numero_subprojeto_atividade",
        "tipo_fonte",
        "codigo_fonte",
        "codigo_unidade_orcamentaria",
    ],
}

CAMPOS_EMPRESAS = {
    "uteis": [
        "cnpj",
        "razao_social",
        "nome_fantasia",
        "situacao_cadastral",
        "porte_empresa",
        "opcao_mei",
        "municipio",
        "uf",
        "natureza_juridica",
        "cnae_principal",
    ],
    "descartaveis": [
        "data_situacao_cadastral",
        "matriz_filial",
        "data_inicio_atividade",
        "cnaes_secundarios",
        "cnaes",
        #################### provavelmente vou precisar!
        "tipo_logradouro",
        "logradouro",
        "numero",
        "complemento",
        "bairro",
        "cep",
        "codigo_municipio",
        "email",
        "telefones",
        #####################################################
        "capital_social",
        "qualificacao_responsavel",
        "ente_federativo",
        "opcao_simples",
        "data_opcao_simples",
        "data_exclusao_simples",
        "data_opcao_mei",
        "data_exclusao_mei",
        "motivo_situacao_cadastral",
        "QSA",
    ],
}


def analisar_campos(registro, campos_uteis):
    """
    Compara os campos de um registro real (dict) com a lista de campos
    definidos como úteis. Ajuda a detectar se a API mudou algum nome de campo.

    Retorna um dict com:
        - campos_faltando: campos úteis que deveriam existir mas não vieram
        - campos_novos: campos que vieram e não estão mapeados (nem em úteis, nem em descartáveis)
    """
    campos_recebidos = set(registro.keys())
    campos_esperados = set(campos_uteis)

    return {
        "campos_faltando": sorted(campos_esperados - campos_recebidos),
        "campos_novos": sorted(campos_recebidos - campos_esperados),
    }


def relatorio_estrutura():
    """Imprime um resumo da estrutura final decidida para os 3 datasets."""
    datasets = {
        "ITENS": CAMPOS_ITENS,
        "DOTAÇÕES": CAMPOS_DOTACOES,
        "EMPRESAS": CAMPOS_EMPRESAS,
    }

    for nome, campos in datasets.items():
        print(f"\n{nome}")
        print(f"  Campos úteis ({len(campos['uteis'])}): {', '.join(campos['uteis'])}")
        print(f"  Campos descartados ({len(campos['descartaveis'])})")


if __name__ == "__main__":
    # teste rápido: mostra a estrutura decidida e valida contra um exemplo real
    relatorio_estrutura()

    item_exemplo = {
        "codigo_municipio": "010",
        "data_realizacao_licitacao": "2026-01-08T00:00:00",
        "numero_licitacao": "080101202502",
        "numero_sequencial_item_licitacao": 9,
        "numero_documento_negociante": "57685527000114",
        "descricao_item_licitacao": "PRESTAÇÃO DE SERVIÇOS",
        "valor_vencedor_item_licitacao": 95000.0,
        "codigo_tipo_negociante": "1",
        "descricao_unidade_item_licitacao": "SERVIÇO",
        "numero_quantidade_item_licitacao": 1.0,
        "valor_unitario_item_licitacao": 95000.0,
        "data_referencia_doc": 202601,
    }

    print("\n\nVALIDAÇÃO CONTRA EXEMPLO REAL (ITENS)")
    resultado = analisar_campos(item_exemplo, CAMPOS_ITENS["uteis"])
    print(resultado)