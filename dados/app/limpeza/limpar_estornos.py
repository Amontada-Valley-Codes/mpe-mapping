"""Conciliação integral de estornos sem dupla subtração."""

from .chaves import (
    chave_pagamento,
    chave_estorno,
    gerar_id,
)
from .diagnostico import Diagnostico
from .limpar_empenhos import base_empenho
from .normalizacao import (
    data,
    moeda,
    referencia_documental,
)


def limpar_estornos(
    registros,
    pagamentos,
    diagnostico=None,
    *,
    estornos_apoio=None,
    pagamentos_existentes=None,
):
    """Concilia documentos do lote com contexto explícito.

    estornos_apoio: documentos brutos usados como evidência.
    pagamentos_existentes: pagamentos normalizados fornecidos
    pela integração a partir dos registros já armazenados.

    O contexto não entra nas listas devolvidas para gravação.
    Esta função não consulta APIs nem banco.

    Pagamento existente ainda não marcado como estornado exige
    atualização pela integração; nesse caso, o lote é bloqueado.
    """
    diagnostico = (
        diagnostico
        if diagnostico is not None
        else Diagnostico()
    )

    def validar_lista(valor, nome):
        if valor is None:
            return []

        if (
            not isinstance(valor, list)
            or not all(
                isinstance(registro, dict)
                for registro in valor
            )
        ):
            raise ValueError(
                f"{nome} deve ser uma lista de dicionários"
            )

        return valor

    estornos_apoio = validar_lista(
        estornos_apoio,
        "estornos_apoio",
    )

    pagamentos_existentes = validar_lista(
        pagamentos_existentes,
        "pagamentos_existentes",
    )

    pagamentos_por_id = {
        pagamento["id_pagamento"]: dict(pagamento)
        for pagamento in pagamentos
    }

    existentes_normalizados = []

    for indice, registro in enumerate(pagamentos_existentes):
        try:
            chave = chave_pagamento(registro)
            id_calculado = gerar_id(chave)

            if registro.get("id_pagamento") != id_calculado:
                raise ValueError(
                    "ID do pagamento existente não corresponde "
                    "à chave completa"
                )

            estado = registro.get("estado_de_estornado")

            if type(estado) is not int or estado not in (0, 1):
                raise ValueError(
                    "Pagamento existente deve informar "
                    "estado_de_estornado como inteiro 0 ou 1"
                )

            if type(registro.get("estornado")) is not bool:
                raise ValueError(
                    "Pagamento existente deve informar "
                    "estornado como booleano"
                )

            # Projeta somente os campos necessários ao contexto.
            existente = {
                "id_pagamento": id_calculado,
                "data_nota_pagamento": data(
                    registro.get("data_nota_pagamento")
                ),
                "data_referencia_doc": referencia_documental(
                    registro.get("data_referencia_doc")
                ),
                "valor_pago": moeda(
                    registro.get("valor_pago")
                ),
                "estado_de_estornado": estado,
                "estornado": registro["estornado"],
            }

            existentes_normalizados.append(existente)

        except (ValueError, TypeError) as erro:
            diagnostico.adicionar(
                "pagamentos_existentes",
                indice,
                "contexto_rejeitado",
                bloqueante=True,
                erro=str(erro),
            )

    existentes_normalizados = diagnostico.unicos(
        existentes_normalizados,
        lambda registro: registro["id_pagamento"],
        "pagamentos_existentes",
    )

    existentes_por_id = {
        registro["id_pagamento"]: registro
        for registro in existentes_normalizados
    }

    # O lote atual tem precedência, mas diferenças relevantes
    # em relação ao contexto precisam ser registradas.
    for id_pagamento, existente in existentes_por_id.items():
        atual = pagamentos_por_id.get(id_pagamento)

        if atual is None:
            continue

        campos_comparacao = (
            "data_nota_pagamento",
            "data_referencia_doc",
            "valor_pago",
            "estado_de_estornado",
        )

        if any(
            atual.get(campo) != existente[campo]
            for campo in campos_comparacao
        ):
            diagnostico.adicionar(
                "pagamentos_existentes",
                None,
                "contexto_conflitante_com_lote",
                bloqueante=True,
                id_pagamento=id_pagamento,
            )

    todos_pagamentos = {
        **existentes_por_id,
        **pagamentos_por_id,
    }

    def normalizar_documentos(documentos, colecao):
        limpos = []

        for indice, registro in enumerate(documentos):
            try:
                novo = dict(registro)
                base = base_empenho(
                    registro,
                    estorno=True,
                )
                base.pop("numero_empenho")
                novo.update(base)

                chave = chave_pagamento(
                    registro,
                    estorno=True,
                )

                novo.update(
                    {
                        "numero_nota_empenho": chave[5],
                        "numero_sub_empenho_nota_pagamento": chave[6],
                        "numero_nota_pagamento": chave[7],
                        "id_estorno": gerar_id(
                            chave_estorno(registro)
                        ),
                        "id_pagamento": gerar_id(chave),
                        "data_referencia_doc": referencia_documental(
                            registro.get("data_referencia_doc")
                        ),
                        "data_estorno": data(
                            registro.get("data_estorno_pagamento")
                        ),
                    }
                )

                novo.pop(
                    "data_estorno_pagamento",
                    None,
                )

                pagamento = todos_pagamentos.get(
                    novo["id_pagamento"]
                )

                if pagamento is None:
                    diagnostico.adicionar(
                        colecao,
                        indice,
                        "estorno_orfao",
                        bloqueante=True,
                        id_pagamento=novo["id_pagamento"],
                    )

                elif (
                    novo["data_estorno"]
                    < pagamento["data_nota_pagamento"]
                ):
                    diagnostico.adicionar(
                        colecao,
                        indice,
                        "estorno_anterior_ao_pagamento",
                        bloqueante=True,
                        id_pagamento=novo["id_pagamento"],
                    )

                limpos.append(novo)

            except (ValueError, TypeError) as erro:
                diagnostico.adicionar(
                    colecao,
                    indice,
                    "registro_rejeitado",
                    bloqueante=True,
                    erro=str(erro),
                )

        return diagnostico.unicos(
            limpos,
            lambda registro: registro["id_estorno"],
            colecao,
            comparar_sem_referencia=True,
        )

    limpos = normalizar_documentos(
        registros,
        "estornos",
    )

    apoio_limpo = normalizar_documentos(
        estornos_apoio,
        "estornos_apoio",
    )

    documentos_conciliacao = diagnostico.unicos(
        limpos + apoio_limpo,
        lambda registro: registro["id_estorno"],
        "conciliacao_estornos",
        comparar_sem_referencia=True,
    )

    ids_estornados = {
        registro["id_pagamento"]
        for registro in documentos_conciliacao
    }

    ids_documentados_no_lote = {
        registro["id_pagamento"]
        for registro in limpos
    }

    referencias_apoio = {}

    for registro in apoio_limpo:
        referencias_apoio.setdefault(
            registro["id_pagamento"],
            set(),
        ).add(
            registro["data_referencia_doc"]
        )

    # Concilia os pagamentos do lote atual.
    for pagamento in pagamentos_por_id.values():
        id_pagamento = pagamento["id_pagamento"]
        tem_documento = id_pagamento in ids_estornados
        marcado = pagamento["estado_de_estornado"] == 1

        if marcado != tem_documento:
            diagnostico.adicionar(
                "pagamentos",
                None,
                (
                    "estado_1_sem_estorno"
                    if marcado
                    else "estorno_sem_estado_1"
                ),
                bloqueante=True,
                id_pagamento=id_pagamento,
            )

        if (
            id_pagamento in referencias_apoio
            and id_pagamento not in ids_documentados_no_lote
        ):
            diagnostico.adicionar(
                "pagamentos",
                None,
                "estorno_conciliado_com_documento_de_apoio",
                bloqueante=False,
                id_pagamento=id_pagamento,
                referencias_documentais=sorted(
                    referencias_apoio[id_pagamento]
                ),
            )

        pagamento["estornado"] = marcado or tem_documento

    # Confere somente os pagamentos externos efetivamente
    # referenciados pelos documentos recebidos.
    for id_pagamento in sorted(ids_estornados):
        if id_pagamento in pagamentos_por_id:
            continue

        existente = existentes_por_id.get(id_pagamento)

        if existente is None:
            continue

        if existente["estado_de_estornado"] != 1:
            diagnostico.adicionar(
                "pagamentos_existentes",
                None,
                "estorno_sem_estado_1",
                bloqueante=True,
                id_pagamento=id_pagamento,
            )

        if not existente["estornado"]:
            diagnostico.adicionar(
                "pagamentos_existentes",
                None,
                "pagamento_existente_requer_atualizacao",
                bloqueante=True,
                id_pagamento=id_pagamento,
            )

        diagnostico.adicionar(
            "estornos",
            None,
            "vinculo_com_pagamento_existente",
            bloqueante=False,
            id_pagamento=id_pagamento,
            referencia_pagamento=existente[
                "data_referencia_doc"
            ],
        )

    # Não devolve documentos de apoio nem pagamentos existentes
    # como registros do lote atual.
    return (
        limpos,
        list(pagamentos_por_id.values()),
    )