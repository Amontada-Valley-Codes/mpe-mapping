"""Identidades estáveis por SHA-1 de chaves normalizadas."""

import hashlib
import json

from .normalizacao import (
    codigo,
    codigo_administrativo,
    data,
    exercicio,
    texto,
)


CAMPOS_EMPENHO = (
    "codigo_municipio",
    "exercicio_orcamento",
    "codigo_orgao",
    "codigo_unidade_orcamentaria",
    "data_emissao_empenho",
    "numero_empenho",
)


def chave_empenho(registro, *, estorno=False):
    """Identifica empenho com seis campos; rejeita partes ausentes."""
    campo_numero = (
        "numero_nota_empenho"
        if estorno
        else "numero_empenho"
    )

    numero = texto(registro.get(campo_numero))

    if not numero:
        raise ValueError(
            "Chave incompleta: número do empenho ausente"
        )

    return (
        codigo(
            registro.get("codigo_municipio"),
            largura=3,
        ),
        str(exercicio(registro.get("exercicio_orcamento"))),
        codigo_administrativo(
            registro.get("codigo_orgao")
        ),
        codigo_administrativo(
            registro.get("codigo_unidade_orcamentaria")
        ),
        data(
            registro.get("data_emissao_empenho")
        ).isoformat(),
        numero,
    )


def chave_pagamento(registro, *, estorno=False):
    """Identifica pagamento com oito campos e aliases do estorno."""
    campo_sub = (
        "numero_sub_empenho_nota_pagamento"
        if estorno
        else "numero_sub_empenho"
    )

    sub = texto(registro.get(campo_sub))
    nota = texto(registro.get("numero_nota_pagamento"))

    if sub is None or nota is None:
        raise ValueError(
            "Chave incompleta: subempenho ou nota de pagamento ausente"
        )

    return chave_empenho(
        registro,
        estorno=estorno,
    ) + (sub, nota)


def chave_estorno(registro):
    """Identifica documento pelo pagamento e pela data do estorno.

    A fonte documentada não fornece número único do estorno.
    A identidade adotada precisa ser conferida com amostra real.
    Mesmo pagamento e data com conteúdo diferente gera conflito.
    """
    return chave_pagamento(
        registro,
        estorno=True,
    ) + (
        data(
            registro.get("data_estorno_pagamento")
        ).isoformat(),
    )


def gerar_id(chave):
    """Calcula SHA-1 do JSON compacto UTF-8 da chave normalizada."""
    conteudo = json.dumps(
        chave,
        ensure_ascii=False,
        separators=(",", ":"),
    )

    return hashlib.sha1(
        conteudo.encode("utf-8")
    ).hexdigest()


def id_empenho(registro):
    """Retorna o ID estável do empenho."""
    return gerar_id(chave_empenho(registro))


def id_pagamento(registro):
    """Retorna o ID estável do pagamento."""
    return gerar_id(chave_pagamento(registro))


def id_estorno(registro):
    """Retorna o ID estável do estorno."""
    return gerar_id(chave_estorno(registro))