import pandas as pd


def analisar_me_epp(df, municipio_codigo=None):
    """
    Analisa ME/EPP por município.

    municipio_codigo:
        Código do município que deseja analisar.
        Se None, analisa todos os municípios.
    """

    df_filtrado = df.copy()

    # ============================================================
    # 1. FILTRAR MUNICÍPIO
    # ============================================================

     # Se um município foi selecionado, filtra
    if municipio_codigo is not None:
        df_filtrado["municipio_codigo"] = (
            df_filtrado["municipio_codigo"]
            .astype(str)
        )

        df_filtrado = df_filtrado[
            df_filtrado["municipio_codigo"] == str(municipio_codigo)
        ]

    # ============================================================
    # 2. CASO NÃO TENHA DADOS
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
    # 3. CONVERTER VALOR
    # ============================================================

    df_filtrado["valor_vencedor"] = pd.to_numeric(
        df_filtrado["valor_vencedor"],
        errors="coerce"
    ).fillna(0)

    # ============================================================
    # 4. NORMALIZAR PORTE
    # ============================================================

    df_filtrado["porte"] = (
        df_filtrado["porte"]
        .fillna("")
        .astype(str)
        .str.strip()
        .str.upper()
    )

    # ============================================================
    # 5. EMPRESAS ÚNICAS
    # ============================================================

    empresas = df_filtrado.drop_duplicates(
        subset=["cnpj_vencedor"]
    )

    total_empresas = len(empresas)

    # ============================================================
    # 6. CLASSIFICAR EMPRESAS
    # ============================================================

    micro_empresas = empresas[
        empresas["porte"].str.contains(
            "MICROEMPRESA",
            na=False
        )
    ]

    pequenas_empresas = empresas[
        empresas["porte"].str.contains(
            "PEQUENO PORTE",
            na=False
        )
    ]

    qtd_me = len(micro_empresas)
    qtd_epp = len(pequenas_empresas)

    qtd_me_epp = qtd_me + qtd_epp

    qtd_demais = (
        total_empresas - qtd_me_epp
    )

    # ============================================================
    # 7. PERCENTUAIS DE EMPRESAS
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
    # 8. VALORES
    # ============================================================

    valor_total = df_filtrado["valor_vencedor"].sum()

    valor_me = df_filtrado[
        df_filtrado["porte"].str.contains(
            "MICROEMPRESA",
            na=False
        )
    ]["valor_vencedor"].sum()

    valor_epp = df_filtrado[
        df_filtrado["porte"].str.contains(
            "PEQUENO PORTE",
            na=False
        )
    ]["valor_vencedor"].sum()

    valor_me_epp = valor_me + valor_epp

    valor_demais = (
        valor_total - valor_me_epp
    )

    # ============================================================
    # 9. PERCENTUAIS POR VALOR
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
    # 10. RETORNO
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