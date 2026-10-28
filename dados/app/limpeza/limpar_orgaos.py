"""Limpeza dos cadastros de órgãos e unidades orçamentárias."""

from .diagnostico import Diagnostico
from .normalizacao import (
    codigo,
    codigo_administrativo,
    exercicio,
    texto,
)


def chave_orgao(registro):
    """Identifica o órgão dentro do município e exercício."""
    return (
        registro["codigo_municipio"],
        registro["exercicio_orcamento"],
        registro["codigo_orgao"],
    )


def chave_unidade(registro):
    """Identifica a unidade, incluindo o órgão na chave."""
    return chave_orgao(registro) + (
        registro["codigo_unidade_orcamentaria"],
    )


def limpar_orgaos(
    orgaos,
    unidades,
    diagnostico=None,
):
    """Normaliza os cadastros sem repetir o corte da Câmara.

    Órgãos e unidades aceitam códigos alfanuméricos.
    O código municipal continua sendo numérico.
    """
    diagnostico = (
        diagnostico
        if diagnostico is not None
        else Diagnostico()
    )

    saidas = []

    configuracoes = (
        (
            "orgaos",
            orgaos,
            chave_orgao,
            "nome_orgao",
        ),
        (
            "unidades_orcamentarias",
            unidades,
            chave_unidade,
            "nome_unidade",
        ),
    )

    for (
        nome,
        registros,
        identidade,
        campo_nome,
    ) in configuracoes:
        limpos = []

        for indice, registro in enumerate(registros):
            try:
                novo = {
                    campo: valor
                    for campo, valor in registro.items()
                    if campo != "data_referencia_doc"
                }

                novo.update(
                    {
                        "codigo_municipio": codigo(
                            registro.get(
                                "codigo_municipio"
                            ),
                            largura=3,
                        ),
                        "exercicio_orcamento": exercicio(
                            registro.get(
                                "exercicio_orcamento"
                            )
                        ),
                        "codigo_orgao": codigo_administrativo(
                            registro.get(
                                "codigo_orgao"
                            )
                        ),
                    }
                )

                if nome == "unidades_orcamentarias":
                    novo[
                        "codigo_unidade_orcamentaria"
                    ] = codigo_administrativo(
                        registro.get(
                            "codigo_unidade_orcamentaria"
                        )
                    )

                novo[campo_nome] = texto(
                    registro.get(campo_nome)
                )

                if not novo[campo_nome]:
                    diagnostico.adicionar(
                        nome,
                        indice,
                        "nome_ausente",
                        campo=campo_nome,
                    )

                limpos.append(novo)

            except (ValueError, TypeError) as erro:
                diagnostico.adicionar(
                    nome,
                    indice,
                    "registro_rejeitado",
                    bloqueante=True,
                    erro=str(erro),
                )

        saidas.append(
            diagnostico.unicos(
                limpos,
                identidade,
                nome,
            )
        )

    return tuple(saidas)