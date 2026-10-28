"""Validação dos relacionamentos por chaves de domínio."""

from .chaves import chave_pagamento, gerar_id
from .limpar_orgaos import (
    chave_orgao,
    chave_unidade,
)


def validar_relacionamentos(
    empenhos,
    pagamentos,
    estornos,
    empresas,
    orgaos,
    unidades,
    pendencias,
    *,
    pagamentos_existentes=None,
):
    """Identifica registros sem os pais necessários.

    Os relacionamentos usam chaves, nunca posição na lista.

    pagamentos_existentes recebe contexto normalizado fornecido
    pela integração. Ele pode resolver o vínculo de um estorno,
    mas não é incluído nos registros do lote.

    Contextos com chave inválida são relacionados no resultado,
    impedindo a aprovação sem interromper o relatório.

    Esta função não consulta o banco.
    """
    if pagamentos_existentes is None:
        pagamentos_existentes = []

    if (
        not isinstance(pagamentos_existentes, list)
        or not all(
            isinstance(registro, dict)
            for registro in pagamentos_existentes
        )
    ):
        raise ValueError(
            "pagamentos_existentes deve ser uma lista "
            "de dicionários"
        )

    ids_pagamentos_existentes = set()
    pagamentos_existentes_invalidos = []

    for indice, registro in enumerate(pagamentos_existentes):
        try:
            id_calculado = gerar_id(
                chave_pagamento(registro)
            )

            if registro.get("id_pagamento") != id_calculado:
                raise ValueError(
                    "ID do pagamento existente não corresponde "
                    "à chave completa"
                )

            ids_pagamentos_existentes.add(id_calculado)

        except (ValueError, TypeError) as erro:
            pagamentos_existentes_invalidos.append(
                {
                    "indice": indice,
                    "erro": str(erro),
                }
            )

    ids_empenhos = {
        registro["id_empenho"]
        for registro in empenhos
    }

    ids_pagamentos = {
        registro["id_pagamento"]
        for registro in pagamentos
    }

    ids_pagamentos_disponiveis = (
        ids_pagamentos | ids_pagamentos_existentes
    )

    cnpjs_empresas = {
        registro["cnpj"]
        for registro in empresas
    }

    ids_orgaos = {
        chave_orgao(registro)
        for registro in orgaos
    }

    ids_unidades = {
        chave_unidade(registro)
        for registro in unidades
    }

    return {
        "pagamentos_existentes_invalidos": (
            pagamentos_existentes_invalidos
        ),
        "pagamentos_orfaos": [
            registro["id_pagamento"]
            for registro in pagamentos
            if registro["id_empenho"] not in ids_empenhos
        ],
        "estornos_orfaos": [
            registro["id_estorno"]
            for registro in estornos
            if (
                registro["id_pagamento"]
                not in ids_pagamentos_disponiveis
            )
        ],
        "empenhos_sem_empresa": [
            registro["id_empenho"]
            for registro in empenhos
            if (
                registro["numero_documento_negociante"]
                not in cnpjs_empresas
            )
        ],
        "empenhos_sem_orgao": [
            registro["id_empenho"]
            for registro in empenhos
            if chave_orgao(registro) not in ids_orgaos
        ],
        "empenhos_sem_unidade": [
            registro["id_empenho"]
            for registro in empenhos
            if chave_unidade(registro) not in ids_unidades
        ],
        "unidades_sem_orgao": [
            list(chave_unidade(registro))
            for registro in unidades
            if chave_orgao(registro) not in ids_orgaos
        ],
        "pendencias_sem_empresa": [
            registro["cnpj"]
            for registro in pendencias
            if registro["cnpj"] not in cnpjs_empresas
        ],
    }