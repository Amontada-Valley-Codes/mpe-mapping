import pandas as pd


def analisar_me_epp(
    df,
    municipio_codigo=None,
    ano_inicio=None,
    ano_fim=None
):
    """
    Analisa ME/EPP.

    Filtros:
        municipio_codigo:
            Código do município.
            Se None, analisa todos.

        ano_inicio:
            Ano inicial.
            Se ano_fim não for informado,
            analisa somente este ano.

        ano_fim:
            Ano final.
            Se informado junto com ano_inicio,
            analisa o intervalo.
    """

    df_filtrado = df.copy()

    # ============================================================
    # 1. FILTRAR MUNICÍPIO
    # ============================================================

    if municipio_codigo is not None:

        df_filtrado["municipio_codigo"] = (
            df_filtrado["municipio_codigo"]
            .astype(str)
        )

        df_filtrado = df_filtrado[
            df_filtrado["municipio_codigo"]
            == str(municipio_codigo)
        ]

    # ============================================================
    # 2. CONVERTER DATA
    # ============================================================

    df_filtrado["data_licitacao"] = pd.to_datetime(
        df_filtrado["data_licitacao"],
        errors="coerce"
    )

    # ============================================================
    # 3. CRIAR COLUNA ANO
    # ============================================================

    df_filtrado["ano"] = (
        df_filtrado["data_licitacao"]
        .dt.year
    )

    # ============================================================
    # 4. FILTRO POR ANO
    # ============================================================

    if ano_inicio is not None:

        ano_inicio = int(ano_inicio)

        # Se não informou ano final,
        # considera somente o ano inicial
        if ano_fim is None:

            df_filtrado = df_filtrado[
                df_filtrado["ano"] == ano_inicio
            ]

        # Se informou os dois anos,
        # considera o intervalo
        else:

            ano_fim = int(ano_fim)

            df_filtrado = df_filtrado[
                (df_filtrado["ano"] >= ano_inicio)
                & (df_filtrado["ano"] <= ano_fim)
            ]

    # ============================================================
    # 5. CASO NÃO TENHA DADOS
    # ============================================================

    if df_filtrado.empty:

        return {
            "total_empresas": 0,
            "micro_empresas": 0,
            "pequenas_empresas": 0,
            "me_epp": 0,
            "demais_empresas": 0,

            "percentual_me": 0,
            "percentual_epp": 0,
            "percentual_me_epp": 0,

            "valor_total": 0,
            "valor_me": 0,
            "valor_epp": 0,
            "valor_me_epp": 0,
            "valor_demais": 0,

            "percentual_valor_me": 0,
            "percentual_valor_epp": 0,
            "percentual_valor_me_epp": 0,
            "percentual_valor_demais": 0,
        }

    # ============================================================
    # 6. CONVERTER VALOR
    # ============================================================

    df_filtrado["valor_vencedor"] = pd.to_numeric(
        df_filtrado["valor_vencedor"],
        errors="coerce"
    ).fillna(0)

    # ============================================================
    # 7. NORMALIZAR PORTE
    # ============================================================

    df_filtrado["porte"] = (
        df_filtrado["porte"]
        .fillna("")
        .astype(str)
        .str.strip()
        .str.upper()
    )

    # ============================================================
    # 8. EMPRESAS ÚNICAS
    # ============================================================

    empresas = df_filtrado.drop_duplicates(
        subset=["cnpj_vencedor"]
    )

    total_empresas = len(empresas)

    # ============================================================
    # 9. CLASSIFICAR EMPRESAS
    # ============================================================

    # A etapa de limpeza do projeto já padroniza
    # os portes como ME, EPP e DEMAIS.
    #
    # Também mantemos MICROEMPRESA e PEQUENO PORTE
    # como alternativas para preservar compatibilidade
    # com dados antigos.

    micro_empresas = empresas[
        empresas["porte"].isin([
            "ME",
            "MICROEMPRESA",
        ])
    ]

    pequenas_empresas = empresas[
        empresas["porte"].isin([
            "EPP",
            "PEQUENO PORTE",
        ])
    ]

    qtd_me = len(micro_empresas)
    qtd_epp = len(pequenas_empresas)

    qtd_me_epp = qtd_me + qtd_epp

    qtd_demais = total_empresas - qtd_me_epp

    # ============================================================
    # 10. PERCENTUAIS DE EMPRESAS
    # ============================================================

    percentual_me = (
        qtd_me / total_empresas * 100
        if total_empresas > 0
        else 0
    )

    percentual_epp = (
        qtd_epp / total_empresas * 100
        if total_empresas > 0
        else 0
    )

    percentual_me_epp = (
        qtd_me_epp / total_empresas * 100
        if total_empresas > 0
        else 0
    )

    # ============================================================
    # 11. VALORES
    # ============================================================

    valor_total = df_filtrado[
        "valor_vencedor"
    ].sum()

    valor_me = df_filtrado[
        df_filtrado["porte"].isin([
            "ME",
            "MICROEMPRESA",
        ])
    ]["valor_vencedor"].sum()

    valor_epp = df_filtrado[
        df_filtrado["porte"].isin([
            "EPP",
            "PEQUENO PORTE",
        ])
    ]["valor_vencedor"].sum()

    valor_me_epp = valor_me + valor_epp

    valor_demais = valor_total - valor_me_epp

    # ============================================================
    # 12. PERCENTUAIS POR VALOR
    # ============================================================

    percentual_valor_me = (
        valor_me / valor_total * 100
        if valor_total > 0
        else 0
    )

    percentual_valor_epp = (
        valor_epp / valor_total * 100
        if valor_total > 0
        else 0
    )

    percentual_valor_me_epp = (
        valor_me_epp / valor_total * 100
        if valor_total > 0
        else 0
    )

    percentual_valor_demais = (
        valor_demais / valor_total * 100
        if valor_total > 0
        else 0
    )

    # ============================================================
    # 13. RETORNO
    # ============================================================

    return {
        "total_empresas": total_empresas,
        "micro_empresas": qtd_me,
        "pequenas_empresas": qtd_epp,
        "me_epp": qtd_me_epp,
        "demais_empresas": qtd_demais,

        "percentual_me": percentual_me,
        "percentual_epp": percentual_epp,
        "percentual_me_epp": percentual_me_epp,

        "valor_total": valor_total,
        "valor_me": valor_me,
        "valor_epp": valor_epp,
        "valor_me_epp": valor_me_epp,
        "valor_demais": valor_demais,

        "percentual_valor_me": percentual_valor_me,
        "percentual_valor_epp": percentual_valor_epp,
        "percentual_valor_me_epp": percentual_valor_me_epp,
        "percentual_valor_demais": percentual_valor_demais,
    }