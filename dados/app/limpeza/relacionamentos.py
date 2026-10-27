"""Validação dos relacionamentos por chaves de domínio."""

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
):
    """Identifica registros sem os pais necessários.

    Os relacionamentos usam chaves, nunca posição na lista.

    Nesta versão, os pais precisam estar no próprio lote.
    A consulta a registros já existentes no banco depende
    da integração futura com a persistência.
    """
    ids_empenhos = {
        registro["id_empenho"]
        for registro in empenhos
    }

    ids_pagamentos = {
        registro["id_pagamento"]
        for registro in pagamentos
    }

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
        "pagamentos_orfaos": [
            registro["id_pagamento"]
            for registro in pagamentos
            if registro["id_empenho"] not in ids_empenhos
        ],
        "estornos_orfaos": [
            registro["id_estorno"]
            for registro in estornos
            if registro["id_pagamento"] not in ids_pagamentos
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