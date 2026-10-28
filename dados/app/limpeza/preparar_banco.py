"""Prepara os registros limpos conforme as tabelas de despesas."""

import re
from datetime import datetime
from decimal import Decimal

from .normalizacao import (
    cnpj,
    data,
    moeda,
    referencia_documental,
    texto,
)


TABELAS = {
    "empresas": "empresas",
    "orgaos": "orgaos",
    "unidades_orcamentarias": "unidades_orcamentarias",
    "empenhos": "empenhos",
    "pagamentos": "pagamentos",
    "estornos": "estornos",
    "pendencias_cadastrais": "pendencias",
}


# Cada entrada associa coluna do banco ao campo da limpeza.
MAPEAMENTO = {
    "empresas": {
        "cnpj": "cnpj",
        "razao_social": "razao_social",
        "nome_fantasia": "nome_fantasia",
        "situacao_cadastral": "situacao_cadastral",
        "municipio": "municipio",
        "uf": "uf",
        "natureza_juridica": "natureza_juridica",
        "cnae_principal": "cnae_principal",
        "porte_empresa": "porte_empresa",
        "classificacao_mpe": "classificacao_mpe",
        "codigo_ibge": "codigo_ibge",
        "data_inicio_atividade": "data_inicio_atividade",
        "opcao_simples": "opcao_simples",
        "opcao_mei": "opcao_mei",
        "status_consulta": "status_consulta",
        "erro_consulta": "erro_consulta",
        "consultado_em": "consultado_em",
    },
    "orgaos": {
        "codigo_municipio": "codigo_municipio",
        "exercicio_orcamento": "exercicio_orcamento",
        "codigo_orgao": "codigo_orgao",
        "nome_orgao": "nome_orgao",
        "codigo_tipo_unidade": "codigo_tipo_unidade",
    },
    "unidades_orcamentarias": {
        "codigo_municipio": "codigo_municipio",
        "exercicio_orcamento": "exercicio_orcamento",
        "codigo_orgao": "codigo_orgao",
        "codigo_unidade_orcamentaria": "codigo_unidade_orcamentaria",
        "nome_unidade": "nome_unidade",
    },
    "empenhos": {
        "id_empenho": "id_empenho",
        "codigo_municipio": "codigo_municipio",
        "exercicio_orcamento": "exercicio_orcamento",
        "codigo_orgao": "codigo_orgao",
        "codigo_unidade_orcamentaria": "codigo_unidade_orcamentaria",
        "data_emissao_empenho": "data_emissao_empenho",
        "numero_empenho": "numero_empenho",
        "data_referencia_doc": "data_referencia_doc",
        "cnpj": "numero_documento_negociante",
        "nome_negociante": "nome_negociante",
        "codigo_natureza": "codigo_elemento_despesa",
        "elemento": "elemento_despesa",
        "valor_empenhado": "valor_empenhado",
        "codigo_funcao": "codigo_funcao",
        "codigo_subfuncao": "codigo_subfuncao",
        "codigo_fonte": "codigo_fonte",
    },
    "pagamentos": {
        "id_pagamento": "id_pagamento",
        "id_empenho": "id_empenho",
        "codigo_municipio": "codigo_municipio",
        "numero_sub_empenho": "numero_sub_empenho",
        "numero_nota_pagamento": "numero_nota_pagamento",
        "data_referencia_doc": "data_referencia_doc",
        "data_nota_pagamento": "data_nota_pagamento",
        "valor_pago": "valor_pago",
        "estornado": "estornado",
    },
    "estornos": {
        "id_estorno": "id_estorno",
        "id_pagamento": "id_pagamento",
        "codigo_municipio": "codigo_municipio",
        "data_referencia_doc": "data_referencia_doc",
        "data_estorno_pagamento": "data_estorno",
        "justificativa": "justificativa",
    },
    "pendencias_cadastrais": {
        "cnpj": "cnpj",
        "status_consulta": "status_consulta",
        "erro_consulta": "erro_consulta",
        "consultado_em": "consultado_em",
    },
}


OBRIGATORIOS = {
    "empresas": {"cnpj"},
    "orgaos": {
        "codigo_municipio",
        "exercicio_orcamento",
        "codigo_orgao",
    },
    "unidades_orcamentarias": {
        "codigo_municipio",
        "exercicio_orcamento",
        "codigo_orgao",
        "codigo_unidade_orcamentaria",
    },
    "empenhos": {
        "id_empenho",
        "codigo_municipio",
        "exercicio_orcamento",
        "codigo_orgao",
        "codigo_unidade_orcamentaria",
        "data_emissao_empenho",
        "numero_empenho",
        "data_referencia_doc",
        "cnpj",
        "codigo_natureza",
        "elemento",
        "valor_empenhado",
    },
    "pagamentos": {
        "id_pagamento",
        "id_empenho",
        "codigo_municipio",
        "numero_sub_empenho",
        "numero_nota_pagamento",
        "data_referencia_doc",
        "data_nota_pagamento",
        "valor_pago",
        "estornado",
    },
    "estornos": {
        "id_estorno",
        "id_pagamento",
        "codigo_municipio",
        "data_referencia_doc",
    },
    "pendencias_cadastrais": {
        "cnpj",
        "status_consulta",
    },
}


# Somente colunas com tamanho máximo definido no modelo.
# String sem tamanho e Text não recebem limite inventado.
LIMITES_TEXTO = {
    "empresas": {
        "codigo_ibge": 7,
        "status_consulta": 30,
    },
    "orgaos": {
        "codigo_municipio": 3,
        "codigo_orgao": 10,
        "codigo_tipo_unidade": 2,
    },
    "unidades_orcamentarias": {
        "codigo_municipio": 3,
        "codigo_orgao": 10,
        "codigo_unidade_orcamentaria": 10,
    },
    "empenhos": {
        "id_empenho": 40,
        "codigo_municipio": 3,
        "codigo_orgao": 10,
        "codigo_unidade_orcamentaria": 10,
        "numero_empenho": 30,
        "data_referencia_doc": 6,
        "cnpj": 14,
        "codigo_natureza": 8,
        "elemento": 2,
        "codigo_funcao": 10,
        "codigo_subfuncao": 10,
        "codigo_fonte": 20,
    },
    "pagamentos": {
        "id_pagamento": 40,
        "id_empenho": 40,
        "codigo_municipio": 3,
        "numero_sub_empenho": 30,
        "numero_nota_pagamento": 30,
        "data_referencia_doc": 6,
    },
    "estornos": {
        "id_estorno": 40,
        "id_pagamento": 40,
        "codigo_municipio": 3,
        "data_referencia_doc": 6,
    },
    "pendencias_cadastrais": {
        "cnpj": 14,
        "status_consulta": 30,
    },
}


CAMPOS_DATA = {
    "data_inicio_atividade",
    "data_emissao_empenho",
    "data_nota_pagamento",
    "data_estorno_pagamento",
}

CAMPOS_BOOLEANOS = {
    "opcao_simples",
    "opcao_mei",
    "estornado",
}

CAMPOS_DINHEIRO = {
    "valor_empenhado",
    "valor_pago",
}

LIMITE_DINHEIRO = Decimal("9999999999999.99")


def instante_consulta(valor):
    """Converte o instante da consulta sem inventar fuso horário."""
    if valor is None or valor == "":
        return None

    if isinstance(valor, datetime):
        instante = valor
    elif isinstance(valor, str):
        instante = datetime.fromisoformat(valor.strip())
    else:
        raise ValueError(
            "consultado_em deve ser datetime ou texto ISO"
        )

    if (
        instante.tzinfo is None
        or instante.utcoffset() is None
    ):
        raise ValueError(
            "consultado_em deve informar o fuso horário"
        )

    return instante


def normalizar_coluna(campo, valor):
    """Converte os tipos necessários sem arredondar dinheiro."""
    if valor is None:
        return None

    if campo in CAMPOS_DINHEIRO:
        valor = moeda(valor)

        if valor > LIMITE_DINHEIRO:
            raise ValueError(
                f"{campo} excede o limite de NUMERIC(15,2)"
            )

        return valor

    if campo in CAMPOS_DATA:
        return data(valor)

    if campo == "consultado_em":
        return instante_consulta(valor)

    if campo in CAMPOS_BOOLEANOS:
        if not isinstance(valor, bool):
            raise ValueError(
                f"{campo} deve chegar normalizado como booleano"
            )

        return valor

    if campo == "exercicio_orcamento":
        if isinstance(valor, bool) or not isinstance(valor, int):
            raise ValueError(
                "exercicio_orcamento deve chegar como ano inteiro"
            )

        return valor

    if campo == "data_referencia_doc":
        return referencia_documental(valor)

    if campo == "cnpj":
        return cnpj(valor)

    if campo.startswith("id_"):
        valor = texto(valor)

        if not valor or not re.fullmatch(
            r"[0-9a-f]{40}",
            valor,
        ):
            raise ValueError(
                f"{campo} deve ser um SHA-1 de 40 caracteres"
            )

        return valor

    if campo == "codigo_ibge":
        valor = texto(valor)

        if not valor or not re.fullmatch(
            r"[0-9]{7}",
            valor,
        ):
            raise ValueError(
                "codigo_ibge deve conter sete dígitos"
            )

        return valor

    return texto(valor)


def preparar_dados_para_banco(dados):
    """Entrega somente as colunas existentes nas sete tabelas.

    Não executa INSERT, UPDATE, DELETE ou qualquer conexão.

    Campos opcionais ausentes tornam-se None.
    Campos obrigatórios ausentes interrompem a preparação.
    Textos acima do limite são rejeitados, nunca truncados.
    """
    if not isinstance(dados, dict):
        raise ValueError(
            "Os dados limpos devem ser um dicionário"
        )

    faltando = set(TABELAS.values()) - set(dados)

    if faltando:
        raise ValueError(
            f"Coleções limpas ausentes: {sorted(faltando)}"
        )

    saida = {}

    for tabela, colecao in TABELAS.items():
        registros = dados[colecao]

        if not isinstance(registros, list):
            raise ValueError(
                f"{colecao}: deve ser uma lista"
            )

        saida[tabela] = []

        for indice, registro in enumerate(registros):
            if not isinstance(registro, dict):
                raise ValueError(
                    f"{colecao}[{indice}]: deve ser dicionário"
                )

            origem = dict(registro)

            # Não confunde código IBGE com código TCE.
            if tabela == "empresas":
                if origem.get("codigo_ibge") in (None, ""):
                    origem["codigo_ibge"] = origem.get(
                        "codigo_municipio_ibge"
                    )

                if origem.get("codigo_ibge") == "":
                    origem["codigo_ibge"] = None

            try:
                preparado = {
                    destino: normalizar_coluna(
                        destino,
                        origem.get(campo_origem),
                    )
                    for destino, campo_origem
                    in MAPEAMENTO[tabela].items()
                }

                for campo, limite in LIMITES_TEXTO[tabela].items():
                    valor = preparado[campo]

                    if valor is not None and len(valor) > limite:
                        raise ValueError(
                            f"{campo} excede o limite "
                            f"de {limite} caracteres"
                        )

                ausentes = {
                    campo
                    for campo in OBRIGATORIOS[tabela]
                    if (
                        preparado[campo] is None
                        or preparado[campo] == ""
                    )
                }

                if ausentes:
                    raise ValueError(
                        "Campos obrigatórios vazios: "
                        f"{sorted(ausentes)}"
                    )

                saida[tabela].append(preparado)

            except (ValueError, TypeError) as erro:
                raise ValueError(
                    f"{tabela}[{indice}]: {erro}"
                ) from erro

    return saida