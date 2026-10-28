"""Validação dos pais existentes fornecidos pela integração."""

from copy import deepcopy

from .chaves import id_empenho
from .diagnostico import Diagnostico
from .limpar_empenhos import limpar_empenhos
from .limpar_empresas import limpar_empresas
from .limpar_orgaos import limpar_orgaos
from .normalizacao import codigo, exercicio


COLECOES_PAIS = (
    "empenhos",
    "empresas",
    "orgaos",
    "unidades_orcamentarias",
)


def preparar_pais_existentes(
    pais,
    parametros,
    diagnostico,
):
    """Valida cópias do contexto sem acessar o banco.

    A integração fornece registros no formato da limpeza.
    Coleções omitidas são consideradas vazias.

    Os registros retornados continuam sendo apenas contexto,
    não uma coleção destinada à gravação.
    """
    vazios = {
        nome: []
        for nome in COLECOES_PAIS
    }

    if pais is None:
        return vazios

    if not isinstance(pais, dict):
        diagnostico.adicionar(
            "pais_existentes",
            None,
            "contexto_rejeitado",
            bloqueante=True,
            erro="pais_existentes deve ser dicionário",
        )
        return vazios

    desconhecidas = set(pais) - set(COLECOES_PAIS)

    if desconhecidas:
        diagnostico.adicionar(
            "pais_existentes",
            None,
            "contexto_rejeitado",
            bloqueante=True,
            erro=(
                "Coleções desconhecidas: "
                f"{sorted(desconhecidas)}"
            ),
        )

    entrada = {
        nome: []
        for nome in COLECOES_PAIS
    }

    for nome in COLECOES_PAIS:
        registros = pais.get(nome, [])

        if not isinstance(registros, list):
            diagnostico.adicionar(
                f"pais_existentes.{nome}",
                None,
                "contexto_rejeitado",
                bloqueante=True,
                erro=(
                    "A coleção deve ser uma lista "
                    "de dicionários"
                ),
            )
            continue

        for indice, registro in enumerate(registros):
            try:
                if not isinstance(registro, dict):
                    raise ValueError(
                        "O registro deve ser dicionário"
                    )

                if nome != "empresas":
                    municipio = codigo(
                        registro.get("codigo_municipio"),
                        largura=3,
                    )

                    ano = exercicio(
                        registro.get("exercicio_orcamento")
                    )

                    if municipio != parametros["codigo_municipio"]:
                        raise ValueError(
                            "Município diferente do lote"
                        )

                    if ano != parametros["ano_orcamento"]:
                        raise ValueError(
                            "Exercício diferente do lote"
                        )

                if nome == "empenhos":
                    if (
                        registro.get("id_empenho")
                        != id_empenho(registro)
                    ):
                        raise ValueError(
                            "ID do empenho existente "
                            "não corresponde à chave"
                        )

                entrada[nome].append(
                    deepcopy(registro)
                )

            except (ValueError, TypeError) as erro:
                diagnostico.adicionar(
                    f"pais_existentes.{nome}",
                    indice,
                    "contexto_rejeitado",
                    bloqueante=True,
                    erro=str(erro),
                )

    # Reutiliza os validadores do domínio nas cópias.
    # O prefixo dos eventos identifica a origem no contexto.
    local = Diagnostico()

    try:
        orgaos, unidades = limpar_orgaos(
            entrada["orgaos"],
            entrada["unidades_orcamentarias"],
            local,
        )

        empresas = limpar_empresas(
            entrada["empresas"],
            local,
        )

        empenhos = limpar_empenhos(
            entrada["empenhos"],
            local,
        )

    finally:
        for evento in local.eventos:
            copia = dict(evento)
            copia["colecao"] = (
                f"pais_existentes.{evento['colecao']}"
            )
            diagnostico.eventos.append(copia)

    return {
        "empenhos": empenhos,
        "empresas": empresas,
        "orgaos": orgaos,
        "unidades_orcamentarias": unidades,
    }