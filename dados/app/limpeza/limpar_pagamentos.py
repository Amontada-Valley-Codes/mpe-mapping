"""Limpeza de pagamentos pela identidade de oito campos."""

from .chaves import (
    chave_empenho,
    chave_pagamento,
    gerar_id,
)
from .diagnostico import Diagnostico
from .limpar_empenhos import base_empenho
from .normalizacao import (
    data,
    moeda,
    referencia_documental,
)


def limpar_pagamentos(
    registros,
    empenhos,
    diagnostico=None,
):
    """Normaliza pagamentos e registra inconsistências.

    Preserva a referência documental exigida pelo banco.
    Pagamento sem empenho é reportado como órfão.
    Valores inválidos são rejeitados com motivo.
    Duplicidades conflitantes interrompem o lote.
    """
    diagnostico = (
        diagnostico
        if diagnostico is not None
        else Diagnostico()
    )

    ids_empenhos = {
        empenho["id_empenho"]
        for empenho in empenhos
    }

    limpos = []

    for indice, registro in enumerate(registros):
        try:
            estado_original = registro.get(
                "estado_de_estornado"
            )

            estado_texto = str(
                estado_original
            ).strip()

            if (
                isinstance(estado_original, bool)
                or estado_texto not in ("0", "1")
            ):
                raise ValueError(
                    "estado_de_estornado deve ser 0 ou 1"
                )

            chave = chave_pagamento(registro)

            novo = {
                campo: valor
                for campo, valor in registro.items()
                if campo != "valor_empenhado_a_pagar"
            }

            novo.update(base_empenho(registro))

            novo.update(
                {
                    "numero_sub_empenho": chave[6],
                    "numero_nota_pagamento": chave[7],
                    "data_referencia_doc": referencia_documental(
                        registro.get(
                            "data_referencia_doc"
                        )
                    ),
                    "data_nota_pagamento": data(
                        registro.get(
                            "data_nota_pagamento"
                        )
                    ),
                    "valor_pago": moeda(
                        registro.get(
                            "valor_nota_pagamento"
                        )
                    ),
                    "estado_de_estornado": int(
                        estado_texto
                    ),
                    "estornado": estado_texto == "1",
                    "id_empenho": gerar_id(
                        chave_empenho(registro)
                    ),
                    "id_pagamento": gerar_id(chave),
                }
            )

            novo.pop(
                "valor_nota_pagamento",
                None,
            )

            if (
                novo["data_nota_pagamento"]
                < novo["data_emissao_empenho"]
            ):
                diagnostico.adicionar(
                    "pagamentos",
                    indice,
                    "pagamento_anterior_ao_empenho",
                    bloqueante=True,
                )

            if novo["id_empenho"] not in ids_empenhos:
                diagnostico.adicionar(
                    "pagamentos",
                    indice,
                    "pagamento_orfao",
                    bloqueante=True,
                    id_pagamento=novo[
                        "id_pagamento"
                    ],
                )

            limpos.append(novo)

        except (ValueError, TypeError) as erro:
            diagnostico.adicionar(
                "pagamentos",
                indice,
                "registro_rejeitado",
                bloqueante=True,
                erro=str(erro),
            )

    return diagnostico.unicos(
        limpos,
        lambda registro: registro["id_pagamento"],
        "pagamentos",
        comparar_sem_referencia=True,
    )