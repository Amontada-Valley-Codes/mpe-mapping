# ============================================================
# SERVICE DE KPIs
# ============================================================
#
# Este arquivo faz a ligação entre:
#
# BANCO DE DADOS
#       ↓
# SERVICE
#       ↓
# ANÁLISE
#       ↓
# API
#
# Ele busca os dados no banco, verifica os filtros
# e chama a função analisar_me_epp().
#
# ============================================================


import pandas as pd
# Pandas será usado para trabalhar com datas e DataFrames.


from fastapi import HTTPException
# HTTPException permite retornar erros HTTP para a API.


from database.get_db import get_itens_com_empresa
# Função responsável por buscar no banco os itens de
# licitação junto com os dados das empresas.


from analise.analise import analisar_me_epp
# Importa a função que realmente calcula os indicadores.


# ============================================================
# FUNÇÃO PRINCIPAL DO SERVICE
# ============================================================

def obter_kpis(
    municipio_codigo: str,
    ano: int,
):
    """
    Busca os dados e calcula os KPIs de MPE.
    """


    # --------------------------------------------------------
    # 1. Busca os dados no banco
    # --------------------------------------------------------

    try:

        df = get_itens_com_empresa()

    except Exception as erro:

        # Mostra o erro no terminal para facilitar o diagnóstico.
        print("ERRO AO CONSULTAR BANCO:")
        print(erro)

        # Retorna erro 500 para a API.
        raise HTTPException(
            status_code=500,
            detail="Erro ao consultar o banco de dados.",
        )


    # --------------------------------------------------------
    # 2. Verifica se o banco retornou dados
    # --------------------------------------------------------

    if df is None or df.empty:

        raise HTTPException(
            status_code=404,
            detail="Nenhum dado encontrado no banco.",
        )


    # Mostra informações no terminal para ajudar
    # durante o desenvolvimento.

    print("\n==============================")
    print("DADOS RECEBIDOS")
    print("==============================")

    print("Quantidade:", len(df))

    print("Colunas:")
    print(list(df.columns))


    # --------------------------------------------------------
    # 3. Verifica se existe a coluna do município
    # --------------------------------------------------------

    if "codigo_municipio" not in df.columns:

        raise HTTPException(
            status_code=500,
            detail=(
                "A coluna codigo_municipio "
                "não existe nos dados."
            ),
        )


    # --------------------------------------------------------
    # 4. Padroniza o código do município
    # --------------------------------------------------------

    df["codigo_municipio"] = (
        df["codigo_municipio"]
        .astype("string")
        .str.strip()
    )


    # Padroniza também o valor recebido pela API.

    municipio_codigo = str(municipio_codigo).strip()


    # --------------------------------------------------------
    # 5. Verifica quais municípios existem
    # --------------------------------------------------------

    municipios = df["codigo_municipio"].unique()

    print("\nMunicípios encontrados:")
    print(municipios)


    # Se o município informado não estiver no banco,
    # retorna 404.

    if municipio_codigo not in municipios:

        raise HTTPException(
            status_code=404,
            detail="Município não encontrado.",
        )


    # --------------------------------------------------------
    # 6. Verifica a coluna de data
    # --------------------------------------------------------

    if "data_licitacao" not in df.columns:

        raise HTTPException(
            status_code=500,
            detail=(
                "A coluna data_licitacao "
                "não existe nos dados."
            ),
        )


    # --------------------------------------------------------
    # 7. Converte a data
    # --------------------------------------------------------

    df["data_licitacao"] = pd.to_datetime(
        df["data_licitacao"],
        errors="coerce",
    )


    # --------------------------------------------------------
    # 8. Filtra município e ano
    # --------------------------------------------------------

    registros = df[
        (df["codigo_municipio"] == municipio_codigo)
        & (df["data_licitacao"].dt.year == int(ano))
    ]


    # --------------------------------------------------------
    # 9. Mostra diagnóstico no terminal
    # --------------------------------------------------------

    print("\n==============================")
    print("DIAGNÓSTICO")
    print("==============================")

    print("Município:", municipio_codigo)

    print("Ano:", ano)

    print("Registros encontrados:", len(registros))


    # --------------------------------------------------------
    # 10. Caso não existam registros
    # --------------------------------------------------------

    if registros.empty:

        # Descobre quais anos existem para aquele município.

        anos = (
            df.loc[
                df["codigo_municipio"] == municipio_codigo,
                "data_licitacao"
            ]
            .dt.year
            .dropna()
            .unique()
        )


        # Converte os anos para inteiros comuns do Python.
        # Isso evita aparecer np.int32(...) na mensagem da API.

        anos_disponiveis = sorted(
            int(ano_disponivel)
            for ano_disponivel in anos
        )


        print("Anos disponíveis:", anos_disponiveis)


        raise HTTPException(
            status_code=404,
            detail=(
                f"Não existem dados para o município "
                f"{municipio_codigo} no ano {ano}. "
                f"Anos disponíveis: {anos_disponiveis}"
            ),
        )


    # --------------------------------------------------------
    # 11. Verifica classificação MPE
    # --------------------------------------------------------

    if "classificacao_mpe" not in df.columns:

        raise HTTPException(
            status_code=500,
            detail=(
                "A coluna classificacao_mpe "
                "não existe nos dados."
            ),
        )


    # Mostra no terminal quantos registros são MPE,
    # OUTROS etc.

    print("\nClassificações encontradas:")

    print(
        registros["classificacao_mpe"]
        .value_counts(dropna=False)
    )


    # --------------------------------------------------------
    # 12. Executa a análise
    # --------------------------------------------------------

    try:

        resultado = analisar_me_epp(
            df,
            municipio_codigo=municipio_codigo,
            ano_inicio=int(ano),
        )

    except Exception as erro:

        print("\n==============================")
        print("ERRO NA ANÁLISE")
        print("==============================")

        print(erro)


        raise HTTPException(
            status_code=500,
            detail=f"Erro ao executar análise: {erro}",
        )


    # --------------------------------------------------------
    # 13. Retorna os resultados
    # --------------------------------------------------------

    return {

        # Código do município utilizado.
        "municipio_codigo": municipio_codigo,

        # Ano utilizado.
        "ano": int(ano),

        # Valor total das compras.
        "valor_total_empenhado": resultado[
            "valor_total"
        ],

        # Participação financeira das MPE.
        "participacao_mpe": resultado[
            "percentual_valor_mpe"
        ],

        # Participação financeira das ME.
        "participacao_me": resultado[
            "percentual_valor_me"
        ],

        # Participação financeira das EPP.
        "participacao_epp": resultado[
            "percentual_valor_epp"
        ],

        # Participação financeira das demais empresas.
        "participacao_outros": resultado[
            "percentual_valor_demais"
        ],
    }