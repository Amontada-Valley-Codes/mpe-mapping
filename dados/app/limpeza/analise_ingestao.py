"""Mapeamento e conferência dos campos da nova ingestão.

Os nomes abaixo são os campos recebidos da ingestão.
A correspondência com as colunas do banco fica em preparar_banco.py.
"""

from .chaves import CAMPOS_EMPENHO


CAMPOS_EMPENHOS = {
    "uteis": list(CAMPOS_EMPENHO) + [
        "data_referencia_doc",
        "codigo_elemento_despesa",
        "numero_documento_negociante",
        "codigo_tipo_negociante",
        "nome_negociante",
        "valor_empenhado",
        "codigo_funcao",
        "codigo_subfuncao",
        "codigo_fonte",
        "tipo_fonte",
    ],
    "descartaveis": {},
}


CAMPOS_PAGAMENTOS = {
    "uteis": list(CAMPOS_EMPENHO) + [
        "data_referencia_doc",
        "numero_sub_empenho",
        "numero_nota_pagamento",
        "data_nota_pagamento",
        "valor_nota_pagamento",
        "estado_de_estornado",
    ],
    "descartaveis": {
        "valor_empenhado_a_pagar": (
            "Não representa o valor pago da nota."
        ),
    },
}


CAMPOS_ESTORNOS = {
    "uteis": list(CAMPOS_EMPENHO[:-1]) + [
        "data_referencia_doc",
        "numero_nota_empenho",
        "numero_sub_empenho_nota_pagamento",
        "numero_nota_pagamento",
        "data_estorno_pagamento",
        "justificativa",
    ],
    "descartaveis": {},
}


CAMPOS_ORGAOS = {
    "uteis": [
        "codigo_municipio",
        "exercicio_orcamento",
        "codigo_orgao",
        "nome_orgao",
        "codigo_tipo_unidade",
    ],
    "descartaveis": {},
}


CAMPOS_UNIDADES = {
    "uteis": [
        "codigo_municipio",
        "exercicio_orcamento",
        "codigo_orgao",
        "codigo_unidade_orcamentaria",
        "nome_unidade",
    ],
    "descartaveis": {},
}


CAMPOS_EMPRESAS = {
    "uteis": [
        "cnpj",
        "razao_social",
        "nome_fantasia",
        "situacao_cadastral",
        "porte_empresa",
        "opcao_mei",
        "opcao_simples",
        "municipio",
        "uf",
        "codigo_ibge",
        "codigo_municipio_ibge",
        "cnae_principal",
        "natureza_juridica",
        "data_inicio_atividade",
        "status_consulta",
        "erro_consulta",
        "consultado_em",
        "referencia_base_cadastral",
        "fonte_cadastral",
    ],
    "descartaveis": {
        "indices_empenhos": (
            "Posição não é chave; o vínculo usa CNPJ."
        ),
    },
}


CAMPOS_PENDENCIAS = {
    "uteis": [
        "cnpj",
        "motivo",
        "status_consulta",
        "erro_consulta",
        "consultado_em",
    ],
    "descartaveis": {
        "indices_empenhos": (
            "Posição não é chave persistente."
        ),
    },
}


MAPAS = {
    "empenhos": CAMPOS_EMPENHOS,
    "pagamentos": CAMPOS_PAGAMENTOS,
    "estornos": CAMPOS_ESTORNOS,
    "orgaos": CAMPOS_ORGAOS,
    "unidades_orcamentarias": CAMPOS_UNIDADES,
    "empresas": CAMPOS_EMPRESAS,
    "pendencias": CAMPOS_PENDENCIAS,
}


def analisar_campos(
    registro,
    campos_uteis,
    descartaveis=(),
):
    """Identifica campos ausentes e campos ainda não mapeados."""
    recebidos = set(registro)
    esperados = set(campos_uteis)
    descartados = set(descartaveis)

    return {
        "campos_faltando": sorted(
            esperados - recebidos
        ),
        "campos_novos": sorted(
            recebidos - esperados - descartados
        ),
    }


def analisar_colecoes(dados):
    """Examina todos os registros das sete coleções.

    As contagens indicam em quantos registros cada campo
    esteve ausente ou apareceu sem estar mapeado.

    Campos úteis incluem informações opcionais e aliases.
    Sua ausência não bloqueia, por si só, o lote.
    """
    resultado = {}

    for nome, mapa in MAPAS.items():
        faltando = {}
        novos = {}

        for registro in dados[nome]:
            analise = analisar_campos(
                registro,
                mapa["uteis"],
                mapa["descartaveis"],
            )

            for campo in analise["campos_faltando"]:
                faltando[campo] = (
                    faltando.get(campo, 0) + 1
                )

            for campo in analise["campos_novos"]:
                novos[campo] = (
                    novos.get(campo, 0) + 1
                )

        resultado[nome] = {
            "campos_ausentes": faltando,
            "campos_novos": novos,
        }

    return resultado