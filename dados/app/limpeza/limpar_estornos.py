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
    referencia_documental,
)


def limpar_estornos(
    registros,
    pagamentos,
    diagnostico=None,
):
    """Retorna estornos e cópias dos pagamentos conciliados.

    Preserva a referência documental de cada estorno.
    Havendo marca ou documento, estornado fica verdadeiro.
    Discordâncias são bloqueantes e precisam de revisão.
    O tratamento considera estorno integral do pagamento.
    """
    diagnostico = (
        diagnostico
        if diagnostico is not None
        else Diagnostico()
    )

    limpos = []

    pagamentos_por_id = {
        pagamento["id_pagamento"]: dict(pagamento)
        for pagamento in pagamentos
    }

    for indice, registro in enumerate(registros):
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
                        registro.get(
                            "data_referencia_doc"
                        )
                    ),
                    "data_estorno": data(
                        registro.get(
                            "data_estorno_pagamento"
                        )
                    ),
                }
            )

            novo.pop(
                "data_estorno_pagamento",
                None,
            )

            pagamento = pagamentos_por_id.get(
                novo["id_pagamento"]
            )

            if pagamento is None:
                diagnostico.adicionar(
                    "estornos",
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
                    "estornos",
                    indice,
                    "estorno_anterior_ao_pagamento",
                    bloqueante=True,
                )

            limpos.append(novo)

        except (ValueError, TypeError) as erro:
            diagnostico.adicionar(
                "estornos",
                indice,
                "registro_rejeitado",
                bloqueante=True,
                erro=str(erro),
            )

    limpos = diagnostico.unicos(
        limpos,
        lambda registro: registro["id_estorno"],
        "estornos",
        comparar_sem_referencia=True,
    )

    ids_estornados = {
        registro["id_pagamento"]
        for registro in limpos
    }

    for pagamento in pagamentos_por_id.values():
        tem_documento = (
            pagamento["id_pagamento"]
            in ids_estornados
        )

        marcado = (
            pagamento["estado_de_estornado"] == 1
        )

        if marcado != tem_documento:
            motivo = (
                "estado_1_sem_estorno"
                if marcado
                else "estorno_sem_estado_1"
            )

            diagnostico.adicionar(
                "pagamentos",
                None,
                motivo,
                bloqueante=True,
                id_pagamento=pagamento["id_pagamento"],
            )

        pagamento["estornado"] = (
            marcado or tem_documento
        )

    return (
        limpos,
        list(pagamentos_por_id.values()),
    )