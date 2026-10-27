"""Preparação dos dados conforme o contrato fornecido pelo banco."""

from copy import deepcopy


TABELAS = {
    "empresas": "empresas",
    "orgaos": "orgaos",
    "unidades_orcamentarias": "unidades_orcamentarias",
    "empenhos": "empenhos",
    "pagamentos": "pagamentos",
    "estornos": "estornos",
    "pendencias_cadastrais": "pendencias",
}


def preparar_dados_para_banco(
    dados,
    *,
    mapeamento,
    colunas_banco,
):
    """Organiza os dados usando nomes de colunas definidos externamente.

    mapeamento:
        {tabela: {coluna_destino: campo_origem}}

    colunas_banco:
        {tabela: coleção dos nomes das colunas reais}

    As colunas reais devem vir do modelo do banco, de forma
    independente do mapeamento, para permitir a conferência.

    Preserva date e Decimal. Não grava dados, não inventa
    valores padrão e não utiliza o modelo antigo de itens/dotações.

    A validação dos tipos e das restrições do banco depende
    da futura integração com os modelos reais.
    """
    tabelas_esperadas = set(TABELAS)

    if (
        set(mapeamento) != tabelas_esperadas
        or set(colunas_banco) != tabelas_esperadas
    ):
        raise ValueError(
            "Informe o contrato das sete tabelas de destino"
        )

    saida = {}

    for tabela, colecao in TABELAS.items():
        mapa = mapeamento[tabela]

        if (
            not isinstance(mapa, dict)
            or set(mapa) != set(colunas_banco[tabela])
        ):
            raise ValueError(
                f"{tabela}: colunas extras ou ausentes "
                "em relação ao banco"
            )

        saida[tabela] = []

        for indice, registro in enumerate(dados[colecao]):
            campos_faltando = (
                set(mapa.values()) - set(registro)
            )

            if campos_faltando:
                raise ValueError(
                    f"{tabela}[{indice}]: "
                    "campos de origem ausentes: "
                    f"{sorted(campos_faltando)}"
                )

            preparado = {
                destino: deepcopy(registro[origem])
                for destino, origem in mapa.items()
            }

            saida[tabela].append(preparado)

    return saida