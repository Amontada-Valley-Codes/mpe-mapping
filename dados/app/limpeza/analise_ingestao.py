"""Mapeamento e conferência dos campos da nova ingestão.

Os nomes abaixo representam campos brutos da ingestão.

uteis: origem de valores persistidos, após as transformações.
validacao: campos usados nas chaves e conferências.
diagnostico: informações de rastreabilidade.
descartaveis: campos sem destino na carga, com justificativa.

A correspondência exata com as colunas do banco está no
MAPEAMENTO de preparar_banco.py. IDs e classificações gerados
pela limpeza não são esperados como campos brutos da API.
"""

from .chaves import CAMPOS_EMPENHO


CAMPOS_EMPENHOS = {
    "uteis": list(CAMPOS_EMPENHO) + [
        "data_referencia_doc",
        "codigo_elemento_despesa",
        "numero_documento_negociante",
        "nome_negociante",
        "valor_empenhado",
        "codigo_funcao",
        "codigo_subfuncao",
        "codigo_fonte",
    ],
    "validacao": [
        "codigo_tipo_negociante",
    ],
    "diagnostico": [],
    "descartaveis": {
        "tipo_fonte": (
            "Não possui coluna no modelo atual; "
            "codigo_fonte é preservado."
        ),
    },
}


CAMPOS_PAGAMENTOS = {
    "uteis": [
        "codigo_municipio",
        "data_referencia_doc",
        "numero_sub_empenho",
        "numero_nota_pagamento",
        "data_nota_pagamento",
        "valor_nota_pagamento",
        "estado_de_estornado",
    ],
    "validacao": list(CAMPOS_EMPENHO[1:]),
    "diagnostico": [],
    "descartaveis": {
        "valor_empenhado_a_pagar": (
            "Não representa o valor pago da nota."
        ),
    },
}


CAMPOS_ESTORNOS = {
    "uteis": [
        "codigo_municipio",
        "data_referencia_doc",
        "data_estorno_pagamento",
        "justificativa",
    ],
    "validacao": list(CAMPOS_EMPENHO[1:-1]) + [
        "numero_nota_empenho",
        "numero_sub_empenho_nota_pagamento",
        "numero_nota_pagamento",
    ],
    "diagnostico": [],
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
    "validacao": [],
    "diagnostico": [],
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
    "validacao": [],
    "diagnostico": [],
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
    ],
    "validacao": [],
    "diagnostico": [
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
        "status_consulta",
        "erro_consulta",
        "consultado_em",
    ],
    "validacao": [],
    "diagnostico": [
        "motivo",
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
    *,
    validacao=(),
    diagnostico=(),
):
    """Identifica campos ausentes e campos ainda não mapeados."""
    recebidos = set(registro)

    esperados = (
        set(campos_uteis)
        | set(validacao)
        | set(diagnostico)
    )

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

    Os grupos descrevem finalidades, não obrigatoriedade.
    Campos opcionais e aliases podem estar ausentes.

    Ausência ou novidade estrutural não bloqueia, por si só,
    o lote. Os módulos de limpeza validam os campos exigidos.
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
                validacao=mapa.get("validacao", ()),
                diagnostico=mapa.get("diagnostico", ()),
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
            "finalidades": {
                "persistencia": list(mapa["uteis"]),
                "validacao": list(
                    mapa.get("validacao", ())
                ),
                "diagnostico": list(
                    mapa.get("diagnostico", ())
                ),
                "descartaveis": dict(
                    mapa["descartaveis"]
                ),
            },
        }

    return resultado