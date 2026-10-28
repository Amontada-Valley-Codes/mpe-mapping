"""Limpeza dos empenhos sem dependência de rede ou banco."""

import re

from .chaves import chave_empenho, gerar_id
from .constantes import DESPESAS_PRINCIPAIS
from .diagnostico import Diagnostico
from .normalizacao import (
    cnpj,
    data,
    moeda,
    referencia_documental,
    texto,
)


def base_empenho(registro, *, estorno=False):
    """Normaliza os seis campos utilizados no vínculo do empenho."""
    chave = chave_empenho(
        registro,
        estorno=estorno,
    )

    return {
        "codigo_municipio": chave[0],
        "exercicio_orcamento": int(chave[1]),
        "codigo_orgao": chave[2],
        "codigo_unidade_orcamentaria": chave[3],
        "data_emissao_empenho": data(chave[4]),
        "numero_empenho": chave[5],
    }


def limpar_empenhos(registros, diagnostico=None):
    """Normaliza empenhos e interrompe duplicidades conflitantes.

    Preserva a referência documental exigida pelo banco.
    Elemento fora das sete categorias permanece como OUTRA.
    Rejeições são registradas e impedem a aprovação do lote.
    """
    diagnostico = (
        diagnostico
        if diagnostico is not None
        else Diagnostico()
    )

    limpos = []

    for indice, registro in enumerate(registros):
        try:
            natureza = texto(
                registro.get("codigo_elemento_despesa")
            )

            if not natureza or not re.fullmatch(
                r"[0-9]{8}",
                natureza,
            ):
                raise ValueError(
                    "Natureza de despesa deve conter oito dígitos"
                )

            novo = dict(registro)

            novo.update(base_empenho(registro))

            novo.update(
                {
                    "numero_documento_negociante": cnpj(
                        registro.get("numero_documento_negociante")
                    ),
                    "codigo_elemento_despesa": natureza,
                    "valor_empenhado": moeda(
                        registro.get("valor_empenhado")
                    ),
                    "nome_negociante": texto(
                        registro.get("nome_negociante")
                    ),
                    "data_referencia_doc": referencia_documental(
                        registro.get("data_referencia_doc")
                    ),
                }
            )

            elemento = natureza[4:6]

            novo["elemento_despesa"] = elemento

            novo["categoria_despesa"] = (
                DESPESAS_PRINCIPAIS.get(
                    elemento,
                    "OUTRA",
                )
            )

            novo["id_empenho"] = gerar_id(
                chave_empenho(novo)
            )

            if novo["categoria_despesa"] == "OUTRA":
                diagnostico.adicionar(
                    "empenhos",
                    indice,
                    "elemento_fora_das_sete_naturezas",
                    elemento=elemento,
                )

            for campo in (
                "codigo_funcao",
                "codigo_subfuncao",
                "codigo_fonte",
                "tipo_fonte",
            ):
                if campo in novo:
                    novo[campo] = texto(novo[campo])

            limpos.append(novo)

        except (ValueError, TypeError) as erro:
            diagnostico.adicionar(
                "empenhos",
                indice,
                "registro_rejeitado",
                bloqueante=True,
                erro=str(erro),
            )

    return diagnostico.unicos(
        limpos,
        lambda registro: registro["id_empenho"],
        "empenhos",
        comparar_sem_referencia=True,
    )