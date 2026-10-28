"""Pipeline de limpeza de despesas municipais."""

import argparse
import calendar
import json
import logging
from copy import deepcopy
from decimal import Decimal

from .analise_ingestao import analisar_colecoes
from .constantes import COLECOES, ELEMENTOS_DESPESA
from .contexto import preparar_pais_existentes
from .diagnostico import ConflitoDuplicidade, Diagnostico
from .limpar_empenhos import limpar_empenhos
from .limpar_empresas import limpar_empresas, limpar_pendencias
from .limpar_estornos import limpar_estornos
from .limpar_orgaos import (
    chave_orgao,
    chave_unidade,
    limpar_orgaos,
)
from .limpar_pagamentos import limpar_pagamentos
from .normalizacao import (
    codigo,
    data,
    exercicio,
    referencia_documental,
)
from .preparar_banco import LIMITE_DINHEIRO, TABELAS
from .relacionamentos import validar_relacionamentos
from .validar_final import serializavel, validar_dados_finais


logger = logging.getLogger(__name__)


def validar_entrada(dados):
    """Confere as sete listas antes de iniciar a limpeza."""
    if not isinstance(dados, dict):
        raise ValueError(
            "O retorno da ingestão deve ser um dicionário"
        )

    faltando = set(COLECOES) - set(dados)

    if faltando:
        raise ValueError(
            "Coleções ausentes na ingestão: "
            + ", ".join(sorted(faltando))
        )

    for nome in COLECOES:
        if not isinstance(dados[nome], list):
            raise ValueError(
                f"{nome}: deve ser lista de dicionários"
            )

        for indice, registro in enumerate(dados[nome]):
            if not isinstance(registro, dict):
                raise ValueError(
                    f"{nome}[{indice}]: deve ser dicionário"
                )

    return {
        nome: dados[nome]
        for nome in COLECOES
    }


def validar_parametros(parametros):
    """Confere o contexto explícito de um mês documental."""
    if not isinstance(parametros, dict):
        raise ValueError(
            "Informe parametros da chamada separadamente"
        )

    exigidos = {
        "codigo_municipio",
        "ano_orcamento",
        "data_inicio",
        "data_fim",
        "elementos_despesa",
    }

    faltando = exigidos - set(parametros)

    if faltando:
        raise ValueError(
            f"Parâmetros ausentes: {sorted(faltando)}"
        )

    inicio = data(parametros["data_inicio"])
    fim = data(parametros["data_fim"])

    if (
        inicio > fim
        or (inicio.year, inicio.month)
        != (fim.year, fim.month)
    ):
        raise ValueError(
            "O pipeline processa um único mês documental por lote"
        )

    ano = exercicio(parametros["ano_orcamento"])

    if ano > inicio.year:
        raise ValueError(
            "Exercício posterior ao período documental"
        )

    elementos = parametros["elementos_despesa"]

    if (
        not isinstance(elementos, (list, tuple, set))
        or not all(
            isinstance(elemento, str)
            for elemento in elementos
        )
        or set(elementos) != set(ELEMENTOS_DESPESA)
    ):
        raise ValueError(
            "elementos_despesa deve conter os sete códigos "
            "da constante ELEMENTOS_DESPESA"
        )

    ultimo_dia = calendar.monthrange(
        fim.year,
        fim.month,
    )[1]

    return {
        "codigo_municipio": codigo(
            parametros["codigo_municipio"],
            largura=3,
        ),
        "ano_orcamento": ano,
        "data_inicio": inicio,
        "data_fim": fim,
        "elementos_despesa": list(ELEMENTOS_DESPESA),
        "referencia_documental": (
            f"{inicio.year:04d}{inicio.month:02d}"
        ),
        "mes_completo": (
            inicio.day == 1
            and fim.day == ultimo_dia
        ),
    }


def _combinar_pais(anteriores, atuais, identidade):
    """Combina contexto e lote apenas para consulta interna.

    Registros do lote prevalecem sobre cópias já armazenadas
    com a mesma identidade, permitindo seu reprocessamento.
    """
    por_chave = {
        identidade(registro): registro
        for registro in anteriores
    }

    por_chave.update(
        {
            identidade(registro): registro
            for registro in atuais
        }
    )

    return list(por_chave.values())


def _processar(
    dados_brutos,
    parametros,
    *,
    estornos_apoio=None,
    pagamentos_existentes=None,
    pais_existentes=None,
):
    """Executa a limpeza e produz seu relatório.

    Os contextos são fornecidos explicitamente pela integração:

    - estornos_apoio: documentos brutos de estorno.
    - pagamentos_existentes: pagamentos normalizados já armazenados.
    - pais_existentes: empenhos, empresas, órgãos e unidades
      no formato da limpeza.

    O contexto não entra nas coleções destinadas à gravação.
    Contagens e totais de documentos consideram somente o lote.

    Esta função não consulta APIs nem banco.
    """
    entrada = validar_entrada(dados_brutos)
    parametros = validar_parametros(parametros)

    logger.info(
        "Recebido: %s",
        {
            nome: len(registros)
            for nome, registros in entrada.items()
        },
    )

    diagnostico = Diagnostico()
    estrutura = analisar_colecoes(entrada)

    colecoes_documentais = (
        "empenhos",
        "pagamentos",
        "estornos",
        "orgaos",
        "unidades_orcamentarias",
    )

    for nome in colecoes_documentais:
        for indice, registro in enumerate(entrada[nome]):
            try:
                municipio = codigo(
                    registro.get("codigo_municipio"),
                    largura=3,
                )

                ano = exercicio(
                    registro.get("exercicio_orcamento")
                )

                if municipio != parametros["codigo_municipio"]:
                    raise ValueError(
                        "Município diferente do contexto da chamada"
                    )

                if ano != parametros["ano_orcamento"]:
                    raise ValueError(
                        "Exercício diferente do contexto da chamada"
                    )

            except (ValueError, TypeError) as erro:
                diagnostico.adicionar(
                    nome,
                    indice,
                    "contexto_inconsistente",
                    bloqueante=True,
                    erro=str(erro),
                )

    # Pagamentos e estornos da carga pertencem ao mês documental.
    # Empenhos anteriores e documentos de apoio ficam separados.
    for nome in ("pagamentos", "estornos"):
        for indice, registro in enumerate(entrada[nome]):
            try:
                referencia = referencia_documental(
                    registro.get("data_referencia_doc")
                )

            except (ValueError, TypeError) as erro:
                diagnostico.adicionar(
                    nome,
                    indice,
                    "referencia_documental_invalida",
                    bloqueante=True,
                    campo="data_referencia_doc",
                    erro=str(erro),
                )
                continue

            if referencia != parametros["referencia_documental"]:
                diagnostico.adicionar(
                    nome,
                    indice,
                    "referencia_fora_do_lote",
                    bloqueante=True,
                    campo="data_referencia_doc",
                    referencia_recebida=referencia,
                    referencia_esperada=parametros[
                        "referencia_documental"
                    ],
                )

    try:
        pais = preparar_pais_existentes(
            pais_existentes,
            parametros,
            diagnostico,
        )

        orgaos, unidades = limpar_orgaos(
            entrada["orgaos"],
            entrada["unidades_orcamentarias"],
            diagnostico,
        )

        empresas = limpar_empresas(
            entrada["empresas"],
            diagnostico,
        )

        empenhos = limpar_empenhos(
            entrada["empenhos"],
            diagnostico,
        )

        # Estas listas resolvem vínculos e classificação.
        # Elas não substituem as coleções da carga.
        disponiveis = {
            "empenhos": _combinar_pais(
                pais["empenhos"],
                empenhos,
                lambda registro: registro["id_empenho"],
            ),
            "empresas": _combinar_pais(
                pais["empresas"],
                empresas,
                lambda registro: registro["cnpj"],
            ),
            "orgaos": _combinar_pais(
                pais["orgaos"],
                orgaos,
                chave_orgao,
            ),
            "unidades_orcamentarias": _combinar_pais(
                pais["unidades_orcamentarias"],
                unidades,
                chave_unidade,
            ),
        }

        pagamentos = limpar_pagamentos(
            entrada["pagamentos"],
            disponiveis["empenhos"],
            diagnostico,
        )

        estornos, pagamentos = limpar_estornos(
            entrada["estornos"],
            pagamentos,
            diagnostico,
            estornos_apoio=estornos_apoio,
            pagamentos_existentes=pagamentos_existentes,
        )

        pendencias = limpar_pendencias(
            entrada["pendencias"],
            empresas,
            diagnostico,
        )

    except ConflitoDuplicidade as erro:
        relatorio = serializavel(
            {
                "versao_contrato": "limpeza-despesas-v1",
                "parametros": parametros,
                "status": "falha_conflito",
                "aprovado_na_limpeza": False,
                "pronto_para_persistencia": False,
                "integracao_banco": (
                    "pendente_de_contrato_e_adaptador"
                ),
                "contagens_entrada": {
                    nome: len(registros)
                    for nome, registros in entrada.items()
                },
                "totais": None,
                "totais_oficiais": False,
                "eventos": diagnostico.eventos,
                "estrutura": estrutura,
                "erro": str(erro),
            }
        )

        return None, relatorio

    # Somente registros do lote seguem para preparação e gravação.
    limpos = {
        "empenhos": empenhos,
        "pagamentos": pagamentos,
        "estornos": estornos,
        "orgaos": orgaos,
        "unidades_orcamentarias": unidades,
        "empresas": empresas,
        "pendencias": pendencias,
    }

    relacionamentos = validar_relacionamentos(
        disponiveis["empenhos"],
        pagamentos,
        estornos,
        disponiveis["empresas"],
        disponiveis["orgaos"],
        disponiveis["unidades_orcamentarias"],
        pendencias,
        pagamentos_existentes=pagamentos_existentes,
    )

    relatorio = validar_dados_finais(
        entrada,
        limpos,
        diagnostico,
        relacionamentos,
        parametros,
        estrutura,
        pais_existentes=disponiveis,
    )

    return limpos, relatorio


def executar_pipeline(
    dados_brutos,
    *,
    parametros,
    persistencia=None,
    simular=False,
    estornos_apoio=None,
    pagamentos_existentes=None,
    pais_existentes=None,
):
    """Retorna relatório e contagens, sem entregar dados à análise.

    Simulação não grava.

    Lotes reprovados ou rejeitados na preparação gravam somente
    o relatório de falha.

    Erros da transação são propagados, sem retornar sucesso.
    Contextos não são reenviados para gravação.
    """
    if not simular and persistencia is None:
        raise ValueError(
            "Persistência nova ainda não configurada; "
            "use simular=True para validar sem banco"
        )

    limpos, relatorio = _processar(
        dados_brutos,
        parametros,
        estornos_apoio=estornos_apoio,
        pagamentos_existentes=pagamentos_existentes,
        pais_existentes=pais_existentes,
    )

    if simular:
        return {
            "relatorio": relatorio,
            "contagens_gravadas": {},
        }

    if not relatorio["aprovado_na_limpeza"]:
        persistencia.salvar_relatorio_falha(
            deepcopy(relatorio)
        )

        return {
            "relatorio": relatorio,
            "contagens_gravadas": {},
        }

    try:
        preparados = persistencia.preparar(limpos)

        if (
            not isinstance(preparados, dict)
            or set(preparados) != set(TABELAS)
        ):
            raise ValueError(
                "O adaptador deve preparar as sete tabelas novas"
            )

        for tabela, colecao in TABELAS.items():
            registros = preparados[tabela]

            if (
                not isinstance(registros, list)
                or not all(
                    isinstance(registro, dict)
                    for registro in registros
                )
                or len(registros) != len(limpos[colecao])
            ):
                raise ValueError(
                    f"{tabela}: preparação alterou "
                    "contagem ou formato do lote"
                )

        for campo, valor in relatorio["totais"].items():
            if Decimal(str(valor)) > LIMITE_DINHEIRO:
                raise ValueError(
                    f"Total {campo} excede o limite "
                    "de NUMERIC(15,2)"
                )

    except (ValueError, TypeError) as erro:
        relatorio["status"] = "falha_preparacao"
        relatorio["aprovado_na_limpeza"] = False
        relatorio["pronto_para_persistencia"] = False
        relatorio["totais_oficiais"] = False
        relatorio["integracao_banco"] = "falha_na_preparacao"

        relatorio["totais_diagnosticos"] = relatorio.get(
            "totais"
        )
        relatorio["totais"] = None

        relatorio.setdefault("eventos", []).append(
            {
                "colecao": "preparacao_banco",
                "indice": None,
                "motivo": "falha_preparacao",
                "bloqueante": True,
                "campo": None,
                "erro": str(erro),
            }
        )

        persistencia.salvar_relatorio_falha(
            deepcopy(relatorio)
        )

        return {
            "relatorio": relatorio,
            "contagens_gravadas": {},
        }

    relatorio["pronto_para_persistencia"] = True
    relatorio["integracao_banco"] = (
        "contrato_preparado_pelo_adaptador"
    )

    # Erro da transação é propagado, sem retornar sucesso.
    persistencia.salvar_lote(
        preparados,
        deepcopy(relatorio),
    )

    return {
        "relatorio": relatorio,
        "contagens_gravadas": {
            nome: len(registros)
            for nome, registros in preparados.items()
        },
    }


def main():
    """Valida arquivos JSON locais sem fazer chamadas de rede."""
    parser = argparse.ArgumentParser(
        description="Validação offline da nova limpeza"
    )

    parser.add_argument(
        "--entrada",
        required=True,
        help="JSON com as sete coleções",
    )

    parser.add_argument(
        "--parametros",
        required=True,
        help="JSON com os parâmetros da chamada",
    )

    argumentos = parser.parse_args()

    with open(
        argumentos.entrada,
        encoding="utf-8",
    ) as arquivo:
        dados = json.load(
            arquivo,
            parse_float=Decimal,
        )

    with open(
        argumentos.parametros,
        encoding="utf-8",
    ) as arquivo:
        parametros = json.load(arquivo)

    resultado = executar_pipeline(
        dados,
        parametros=parametros,
        simular=True,
    )

    print(
        json.dumps(
            resultado,
            ensure_ascii=False,
            indent=2,
            allow_nan=False,
        )
    )

    aprovado = resultado["relatorio"]["aprovado_na_limpeza"]
    raise SystemExit(0 if aprovado else 1)


if __name__ == "__main__":
    main()