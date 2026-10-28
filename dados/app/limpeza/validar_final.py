"""Relatório de validação da limpeza de despesas municipais."""

import json
from datetime import date, datetime
from decimal import Decimal, localcontext

from .analise_ingestao import MAPAS
from .constantes import (
    DESPESAS_PRINCIPAIS,
    RESSALVA_PORTE,
    RESSALVA_ESCOPO,
)


def serializavel(valor):
    """Converte Decimal e datas para um relatório JSON válido."""
    def converter(objeto):
        if isinstance(objeto, Decimal):
            if not objeto.is_finite():
                raise ValueError(
                    "Decimal não finito no relatório"
                )
            return format(objeto, "f")

        if isinstance(objeto, (datetime, date)):
            return objeto.isoformat()

        raise TypeError(
            f"Tipo não serializável: {type(objeto).__name__}"
        )

    return json.loads(
        json.dumps(
            valor,
            default=converter,
            ensure_ascii=False,
            allow_nan=False,
        )
    )


def somar(valores):
    """Soma valores Decimal com precisão suficiente para o total."""
    valores = list(valores)

    precisoes = [
        len(valor.as_tuple().digits)
        + abs(valor.adjusted())
        + len(str(len(valores)))
        + 4
        for valor in valores
    ]

    with localcontext() as contexto:
        contexto.prec = max([28] + precisoes)
        return sum(valores, Decimal("0.00"))


def brancos(dados):
    """Conta campos nulos ou vazios em cada coleção."""
    resultado = {}

    for nome, registros in dados.items():
        campos = set(MAPAS[nome]["uteis"])

        for registro in registros:
            campos.update(registro)

        por_campo = {}

        for campo in sorted(campos):
            quantidade = sum(
                registro.get(campo) is None
                or (
                    isinstance(registro.get(campo), str)
                    and not registro[campo].strip()
                )
                for registro in registros
            )

            percentual = (
                Decimal(quantidade)
                / Decimal(len(registros))
                * 100
                if registros
                else None
            )

            por_campo[campo] = {
                "quantidade": quantidade,
                "percentual": percentual,
            }

        resultado[nome] = {
            "registros": len(registros),
            "por_campo": por_campo,
        }

    return resultado


def validar_dados_finais(
    dados_brutos,
    dados_limpos,
    diagnostico,
    relacionamentos,
    parametros,
    estrutura,
    *,
    pais_existentes=None,
):
    """Gera totais e indica se o lote foi aprovado na limpeza.

    Pais existentes são usados apenas para resolver informações
    dos pagamentos, como natureza e porte.

    Totais e contagens de documentos consideram somente o lote.
    Órfãos e eventos bloqueantes impedem a aprovação.
    Aprovação na limpeza não comprova integração com o banco.
    """
    empenhos = dados_limpos["empenhos"]
    pagamentos = dados_limpos["pagamentos"]
    pais_existentes = pais_existentes or {}

    por_empenho = {
        registro["id_empenho"]: registro
        for registro in pais_existentes.get("empenhos", [])
    }
    por_empenho.update(
        {
            registro["id_empenho"]: registro
            for registro in empenhos
        }
    )

    por_empresa = {
        registro["cnpj"]: registro
        for registro in pais_existentes.get("empresas", [])
    }
    por_empresa.update(
        {
            registro["cnpj"]: registro
            for registro in dados_limpos["empresas"]
        }
    )

    bruto = somar(
        registro["valor_pago"]
        for registro in pagamentos
    )

    estornado = somar(
        registro["valor_pago"]
        for registro in pagamentos
        if registro["estornado"]
    )

    liquido = somar(
        registro["valor_pago"]
        for registro in pagamentos
        if not registro["estornado"]
    )

    naturezas = {
        elemento: {
            "categoria_despesa": categoria,
            "quantidade_pagamentos": 0,
            "valor_pago_liquido": Decimal("0.00"),
        }
        for elemento, categoria in DESPESAS_PRINCIPAIS.items()
    }

    portes = {
        porte: {
            "quantidade_pagamentos": 0,
            "valor_pago_liquido": Decimal("0.00"),
        }
        for porte in ("ME", "EPP", "DEMAIS", "NÃO INFORMADO")
    }

    parcelas_natureza = {}
    parcelas_porte = {}
    valores_porte_conhecido = []

    for pagamento in pagamentos:
        if pagamento["estornado"]:
            continue

        empenho = por_empenho.get(
            pagamento["id_empenho"]
        )

        elemento = (
            empenho["elemento_despesa"]
            if empenho
            else "SEM EMPENHO"
        )

        empresa = (
            por_empresa.get(
                empenho["numero_documento_negociante"]
            )
            if empenho
            else None
        )

        porte = (
            empresa["porte_empresa"]
            if empresa
            else "NÃO INFORMADO"
        )

        grupo = naturezas.setdefault(
            elemento,
            {
                "categoria_despesa": "OUTRA",
                "quantidade_pagamentos": 0,
                "valor_pago_liquido": Decimal("0.00"),
            },
        )

        grupo["quantidade_pagamentos"] += 1
        portes[porte]["quantidade_pagamentos"] += 1

        parcelas_natureza.setdefault(
            elemento, []
        ).append(pagamento["valor_pago"])

        parcelas_porte.setdefault(
            porte, []
        ).append(pagamento["valor_pago"])

        if porte != "NÃO INFORMADO":
            valores_porte_conhecido.append(
                pagamento["valor_pago"]
            )

    for elemento, valores in parcelas_natureza.items():
        naturezas[elemento]["valor_pago_liquido"] = somar(
            valores
        )

    for porte, valores in parcelas_porte.items():
        portes[porte]["valor_pago_liquido"] = somar(valores)

    tem_evento_bloqueante = any(
        evento["bloqueante"]
        for evento in diagnostico.eventos
    )

    tem_relacionamento_pendente = any(
        relacionamentos.values()
    )

    aprovado = (
        not tem_evento_bloqueante
        and not tem_relacionamento_pendente
    )

    cobertura = (
        somar(valores_porte_conhecido) / liquido * 100
        if liquido
        else None
    )

    relatorio = {
        "versao_contrato": "limpeza-despesas-v1",
        "parametros": parametros,
        "status": (
            "aprovado_na_limpeza"
            if aprovado
            else "falha_validacao"
        ),
        "aprovado_na_limpeza": aprovado,
        "pronto_para_persistencia": False,
        "integracao_banco": (
            "pendente_de_contrato_e_adaptador"
        ),
        "contagens_entrada": {
            nome: len(registros)
            for nome, registros in dados_brutos.items()
        },
        "contagens_limpas": {
            nome: len(registros)
            for nome, registros in dados_limpos.items()
        },
        "totais": {
            "valor_empenhado": somar(
                registro["valor_empenhado"]
                for registro in empenhos
            ),
            "valor_pago_bruto": bruto,
            "valor_estornado": estornado,
            "valor_pago_liquido": liquido,
        },
        "totais_oficiais": aprovado,
        "por_natureza": naturezas,
        "por_porte": portes,
        "cobertura_porte_percentual": cobertura,
        "brancos": brancos(dados_brutos),
        "estrutura": estrutura,
        "relacionamentos": {
            nome: {
                "quantidade": len(registros),
                "amostra": registros[:10],
            }
            for nome, registros in relacionamentos.items()
        },
        "eventos": diagnostico.eventos,
        "pendencias_cadastrais": {
            "quantidade": len(dados_limpos["pendencias"]),
            "amostra": dados_limpos["pendencias"][:10],
        },
        "ressalvas": [
            RESSALVA_PORTE,
            RESSALVA_ESCOPO,
        ],
    }

    return serializavel(relatorio)


def imprimir_relatorio(relatorio):
    """Exibe o relatório sem converter dinheiro para float."""
    print(
        json.dumps(
            relatorio,
            indent=2,
            ensure_ascii=False,
            allow_nan=False,
        )
    )


def preparar_relatorio_para_banco(relatorio):
    """Expõe os campos resumidos esperados pelo banco.

    Mantém o detalhamento original em uma cópia serializável.
    Informação não produzida permanece None.
    """
    preparado = serializavel(relatorio)
    totais = preparado.get("totais")

    campos_monetarios = (
        "valor_empenhado",
        "valor_pago_bruto",
        "valor_estornado",
        "valor_pago_liquido",
    )

    for campo in campos_monetarios:
        preparado[campo] = (
            totais.get(campo)
            if isinstance(totais, dict)
            else None
        )

    relacionamentos = preparado.get("relacionamentos", {})
    pagamentos_orfaos = relacionamentos.get("pagamentos_orfaos")

    preparado["quantidade_pagamentos_orfaos"] = (
        pagamentos_orfaos.get("quantidade")
        if isinstance(pagamentos_orfaos, dict)
        else None
    )

    pendencias = preparado.get("pendencias_cadastrais")

    preparado["quantidade_pendencias_cadastrais"] = (
        pendencias.get("quantidade")
        if isinstance(pendencias, dict)
        else None
    )

    if isinstance(totais, dict):
        motivos_divergencia = {
            "estado_1_sem_estorno",
            "estorno_sem_estado_1",
        }

        preparado["quantidade_divergencias_estorno"] = sum(
            evento.get("motivo") in motivos_divergencia
            for evento in preparado.get("eventos", [])
        )
    else:
        preparado["quantidade_divergencias_estorno"] = None

    return preparado