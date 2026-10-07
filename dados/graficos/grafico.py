import pandas as pd
import plotly.express as px


# ============================================================
# 1. VALOR DAS COMPRAS POR PORTE
# ============================================================

def grafico_valor_por_porte(itens, empresas):

    df = itens.merge(
        empresas[[
            "cnpj",
            "porte_empresa",
            "classificacao_mpe"
        ]],
        left_on="cnpj_vencedor",
        right_on="cnpj",
        how="left"
    )

    df = df.drop_duplicates(subset=["id_item"])

    df["valor_vencedor"] = pd.to_numeric(
        df["valor_vencedor"],
        errors="coerce"
    ).fillna(0)

    df["porte"] = df["porte_empresa"].fillna("NÃO INFORMADO")

    resultado = (
        df.groupby("porte", as_index=False)["valor_vencedor"]
        .sum()
        .rename(columns={
            "valor_vencedor": "valor"
        })
    )

    fig = px.bar(
        resultado,
        x="porte",
        y="valor",
        title="Valor das Compras por Porte Empresarial",
        labels={
            "porte": "Porte da empresa",
            "valor": "Valor contratado (R$)"
        },
        text_auto=".2s"
    )

    return fig


# ============================================================
# 2. PERCENTUAL DO VALOR POR PORTE
# ============================================================

def grafico_percentual_valor_por_porte(itens, empresas):

    df = itens.merge(
        empresas[[
            "cnpj",
            "porte_empresa"
        ]],
        left_on="cnpj_vencedor",
        right_on="cnpj",
        how="left"
    )

    df = df.drop_duplicates(subset=["id_item"])

    df["valor_vencedor"] = pd.to_numeric(
        df["valor_vencedor"],
        errors="coerce"
    ).fillna(0)

    resultado = (
        df.groupby("porte_empresa", as_index=False)["valor_vencedor"]
        .sum()
    )

    total = resultado["valor_vencedor"].sum()

    resultado["percentual"] = (
        resultado["valor_vencedor"] / total * 100
        if total > 0
        else 0
    )

    fig = px.pie(
        resultado,
        names="porte_empresa",
        values="valor_vencedor",
        title="Distribuição do valor contratado por porte empresarial"
    )

    return fig


# ============================================================
# 3. MPE X DEMAIS EMPRESAS
# ============================================================

def grafico_valor_mpe_vs_demais(itens, empresas):

    df = itens.merge(
        empresas[[
            "cnpj",
            "classificacao_mpe"
        ]],
        left_on="cnpj_vencedor",
        right_on="cnpj",
        how="left"
    )

    df = df.drop_duplicates(subset=["id_item"])

    df["valor_vencedor"] = pd.to_numeric(
        df["valor_vencedor"],
        errors="coerce"
    ).fillna(0)

    df["grupo"] = df["classificacao_mpe"].map({
        "MPE": "MPE",
        "OUTROS": "Demais empresas"
    }).fillna("Não informado")

    resultado = (
        df.groupby("grupo", as_index=False)["valor_vencedor"]
        .sum()
        .rename(columns={
            "valor_vencedor": "valor"
        })
    )

    fig = px.bar(
        resultado,
        x="grupo",
        y="valor",
        title="Valor contratado: MPEs x demais empresas",
        labels={
            "grupo": "Grupo",
            "valor": "Valor contratado (R$)"
        },
        text_auto=".2s"
    )

    return fig


# ============================================================
# 4. QUANTIDADE DE EMPRESAS POR PORTE
# ============================================================

def grafico_empresas_por_porte(itens, empresas):

    vencedoras = itens[
        ["cnpj_vencedor"]
    ].drop_duplicates()

    df = vencedoras.merge(
        empresas[[
            "cnpj",
            "porte_empresa"
        ]],
        left_on="cnpj_vencedor",
        right_on="cnpj",
        how="left"
    )

    df["porte_empresa"] = (
        df["porte_empresa"]
        .fillna("NÃO INFORMADO")
    )

    resultado = (
        df.groupby("porte_empresa")
        .size()
        .reset_index(name="quantidade")
    )

    fig = px.pie(
        resultado,
        names="porte_empresa",
        values="quantidade",
        title="Empresas vencedoras por porte"
    )

    return fig


# ============================================================
# 5. PERCENTUAL DE EMPRESAS MPE
# ============================================================

def grafico_percentual_empresas_por_porte(itens, empresas):

    vencedoras = itens[
        ["cnpj_vencedor"]
    ].drop_duplicates()

    df = vencedoras.merge(
        empresas[[
            "cnpj",
            "porte_empresa"
        ]],
        left_on="cnpj_vencedor",
        right_on="cnpj",
        how="left"
    )

    df["porte_empresa"] = (
        df["porte_empresa"]
        .fillna("NÃO INFORMADO")
    )

    resultado = (
        df.groupby("porte_empresa")
        .size()
        .reset_index(name="quantidade")
    )

    fig = px.bar(
        resultado,
        x="porte_empresa",
        y="quantidade",
        title="Quantidade de empresas vencedoras por porte",
        labels={
            "porte_empresa": "Porte da empresa",
            "quantidade": "Quantidade de empresas"
        },
        text_auto=True
    )

    return fig


# ============================================================
# 6. MICROEMPRESA X EMPRESA DE PEQUENO PORTE
# ============================================================

def grafico_me_vs_epp(itens, empresas):

    vencedoras = itens[
        ["cnpj_vencedor"]
    ].drop_duplicates()

    df = vencedoras.merge(
        empresas[[
            "cnpj",
            "porte_empresa"
        ]],
        left_on="cnpj_vencedor",
        right_on="cnpj",
        how="left"
    )

    df = df[
        df["porte_empresa"].isin([
            "ME",
            "EPP",
            "MICROEMPRESA",
            "EMPRESA DE PEQUENO PORTE"
        ])
    ]

    resultado = (
        df.groupby("porte_empresa")
        .size()
        .reset_index(name="quantidade")
    )

    fig = px.bar(
        resultado,
        x="porte_empresa",
        y="quantidade",
        title="Microempresas x Empresas de Pequeno Porte",
        labels={
            "porte_empresa": "Porte",
            "quantidade": "Quantidade de empresas"
        },
        text_auto=True
    )

    return fig


# ============================================================
# 7. VALOR MÉDIO POR EMPRESA
# ============================================================

def grafico_valor_medio_por_empresa(itens, empresas):

    df = itens.merge(
        empresas[[
            "cnpj",
            "porte_empresa"
        ]],
        left_on="cnpj_vencedor",
        right_on="cnpj",
        how="left"
    )

    df = df.drop_duplicates(subset=["id_item"])

    df["valor_vencedor"] = pd.to_numeric(
        df["valor_vencedor"],
        errors="coerce"
    ).fillna(0)

    resultado = (
        df.groupby("cnpj_vencedor", as_index=False)
        .agg(
            valor_total=("valor_vencedor", "sum")
        )
    )

    resultado["porte_empresa"] = resultado["cnpj_vencedor"].map(
        df.drop_duplicates("cnpj_vencedor")
        .set_index("cnpj_vencedor")["porte_empresa"]
    )

    resultado = (
        resultado.groupby("porte_empresa", as_index=False)
        .agg(
            valor_medio=("valor_total", "mean")
        )
    )

    fig = px.bar(
        resultado,
        x="porte_empresa",
        y="valor_medio",
        title="Valor médio contratado por empresa",
        labels={
            "porte_empresa": "Porte da empresa",
            "valor_medio": "Valor médio contratado (R$)"
        },
        text_auto=".2s"
    )

    return fig


# ============================================================
# 8. VALOR DAS MPEs POR ANO
# ============================================================

def grafico_valor_mpe_por_ano(itens, empresas):

    df = itens.merge(
        empresas[[
            "cnpj",
            "classificacao_mpe"
        ]],
        left_on="cnpj_vencedor",
        right_on="cnpj",
        how="left"
    )

    df = df.drop_duplicates(subset=["id_item"])

    df["data_licitacao"] = pd.to_datetime(
        df["data_licitacao"],
        errors="coerce"
    )

    df["ano"] = df["data_licitacao"].dt.year

    df["valor_vencedor"] = pd.to_numeric(
        df["valor_vencedor"],
        errors="coerce"
    ).fillna(0)

    df = df[df["classificacao_mpe"] == "MPE"]

    resultado = (
        df.groupby("ano", as_index=False)["valor_vencedor"]
        .sum()
        .rename(columns={
            "valor_vencedor": "valor"
        })
    )

    fig = px.line(
        resultado,
        x="ano",
        y="valor",
        markers=True,
        title="Valor contratado por MPEs ao longo dos anos",
        labels={
            "ano": "Ano",
            "valor": "Valor contratado (R$)"
        }
    )

    return fig


# ============================================================
# 9. EVOLUÇÃO DA PARTICIPAÇÃO FINANCEIRA DAS MPEs
# ============================================================

def grafico_evolucao_shares_mpe(itens, empresas):

    df = itens.merge(
        empresas[[
            "cnpj",
            "classificacao_mpe"
        ]],
        left_on="cnpj_vencedor",
        right_on="cnpj",
        how="left"
    )

    df = df.drop_duplicates(subset=["id_item"])

    df["data_licitacao"] = pd.to_datetime(
        df["data_licitacao"],
        errors="coerce"
    )

    df["ano"] = df["data_licitacao"].dt.year

    df["valor_vencedor"] = pd.to_numeric(
        df["valor_vencedor"],
        errors="coerce"
    ).fillna(0)

    total_ano = (
        df.groupby("ano")["valor_vencedor"]
        .sum()
    )

    mpe_ano = (
        df[df["classificacao_mpe"] == "MPE"]
        .groupby("ano")["valor_vencedor"]
        .sum()
    )

    resultado = pd.DataFrame({
        "valor_total": total_ano,
        "valor_mpe": mpe_ano
    }).fillna(0).reset_index()

    resultado["percentual_mpe"] = (
        resultado["valor_mpe"] /
        resultado["valor_total"] *
        100
    )

    fig = px.line(
        resultado,
        x="ano",
        y="percentual_mpe",
        markers=True,
        title="Participação financeira das MPEs ao longo dos anos",
        labels={
            "ano": "Ano",
            "percentual_mpe": "Participação das MPEs (%)"
        }
    )

    return fig


# ============================================================
# 10. EVOLUÇÃO DA PARTICIPAÇÃO DAS EMPRESAS MPE
# ============================================================

def grafico_evolucao_participacao_empresas_mpe(itens, empresas):

    df = itens.merge(
        empresas[[
            "cnpj",
            "classificacao_mpe"
        ]],
        left_on="cnpj_vencedor",
        right_on="cnpj",
        how="left"
    )

    df["data_licitacao"] = pd.to_datetime(
        df["data_licitacao"],
        errors="coerce"
    )

    df["ano"] = df["data_licitacao"].dt.year

    empresas_ano = (
        df.groupby("ano")["cnpj_vencedor"]
        .nunique()
        .rename("total_empresas")
    )

    empresas_mpe = (
        df[df["classificacao_mpe"] == "MPE"]
        .groupby("ano")["cnpj_vencedor"]
        .nunique()
        .rename("empresas_mpe")
    )

    resultado = pd.concat(
        [
            empresas_ano,
            empresas_mpe
        ],
        axis=1
    ).fillna(0)

    resultado["percentual_mpe"] = (
        resultado["empresas_mpe"] /
        resultado["total_empresas"] *
        100
    )

    resultado = resultado.reset_index()

    fig = px.line(
        resultado,
        x="ano",
        y="percentual_mpe",
        markers=True,
        title="Participação das MPEs entre as empresas vencedoras",
        labels={
            "ano": "Ano",
            "percentual_mpe": "Participação (%)"
        }
    )

    return fig


# ============================================================
# 11. CRESCIMENTO DO VALOR CONTRATADO COM MPEs
# ============================================================

def grafico_crescimento_mpe(itens, empresas):

    df = itens.merge(
        empresas[[
            "cnpj",
            "classificacao_mpe"
        ]],
        left_on="cnpj_vencedor",
        right_on="cnpj",
        how="left"
    )

    df = df.drop_duplicates(subset=["id_item"])

    df["data_licitacao"] = pd.to_datetime(
        df["data_licitacao"],
        errors="coerce"
    )

    df["ano"] = df["data_licitacao"].dt.year

    df["valor_vencedor"] = pd.to_numeric(
        df["valor_vencedor"],
        errors="coerce"
    ).fillna(0)

    df = df[df["classificacao_mpe"] == "MPE"]

    resultado = (
        df.groupby("ano", as_index=False)["valor_vencedor"]
        .sum()
        .rename(columns={
            "valor_vencedor": "valor"
        })
    )

    resultado["crescimento_percentual"] = (
        resultado["valor"].pct_change() * 100
    )

    fig = px.line(
        resultado,
        x="ano",
        y="crescimento_percentual",
        markers=True,
        title="Crescimento anual do valor contratado com MPEs",
        labels={
            "ano": "Ano",
            "crescimento_percentual": "Crescimento (%)"
        }
    )

    return fig


# ============================================================
# 12. VALOR POR ORIGEM GEOGRÁFICA
# ============================================================

def grafico_valor_por_origem_geografica(
    itens,
    empresas,
    municipios
):

    df = itens.merge(
        empresas[[
            "cnpj",
            "municipio",
            "uf"
        ]],
        left_on="cnpj_vencedor",
        right_on="cnpj",
        how="left"
    )

    df = df.merge(
        municipios[[
            "codigo_municipio",
            "nome_municipio"
        ]],
        on="codigo_municipio",
        how="left"
    )

    df = df.drop_duplicates(subset=["id_item"])

    df["valor_vencedor"] = pd.to_numeric(
        df["valor_vencedor"],
        errors="coerce"
    ).fillna(0)

    df["municipio_empresa"] = (
        df["municipio"]
        .fillna("")
        .astype(str)
        .str.upper()
        .str.strip()
    )

    df["municipio_contratante"] = (
        df["nome_municipio"]
        .fillna("")
        .astype(str)
        .str.upper()
        .str.strip()
    )

    df["uf"] = (
        df["uf"]
        .fillna("")
        .astype(str)
        .str.upper()
        .str.strip()
    )

    df["origem"] = "Fora do Ceará"

    df.loc[
        df["uf"] == "CE",
        "origem"
    ] = "Outro município do Ceará"

    df.loc[
        (
            df["uf"] == "CE"
        )
        &
        (
            df["municipio_empresa"] ==
            df["municipio_contratante"]
        ),
        "origem"
    ] = "Próprio município"

    resultado = (
        df.groupby("origem", as_index=False)["valor_vencedor"]
        .sum()
        .rename(columns={
            "valor_vencedor": "valor"
        })
    )

    fig = px.bar(
        resultado,
        x="origem",
        y="valor",
        title="Valor contratado por origem geográfica da empresa",
        labels={
            "origem": "Origem da empresa",
            "valor": "Valor contratado (R$)"
        },
        text_auto=".2s"
    )

    return fig


# ============================================================
# 13. PERCENTUAL POR ORIGEM GEOGRÁFICA
# ============================================================

def grafico_percentual_por_origem_geografica(
    itens,
    empresas,
    municipios
):

    df = itens.merge(
        empresas[[
            "cnpj",
            "municipio",
            "uf"
        ]],
        left_on="cnpj_vencedor",
        right_on="cnpj",
        how="left"
    )

    df = df.merge(
        municipios[[
            "codigo_municipio",
            "nome_municipio"
        ]],
        on="codigo_municipio",
        how="left"
    )

    df = df.drop_duplicates(subset=["id_item"])

    df["valor_vencedor"] = pd.to_numeric(
        df["valor_vencedor"],
        errors="coerce"
    ).fillna(0)

    df["municipio_empresa"] = (
        df["municipio"]
        .fillna("")
        .astype(str)
        .str.upper()
        .str.strip()
    )

    df["municipio_contratante"] = (
        df["nome_municipio"]
        .fillna("")
        .astype(str)
        .str.upper()
        .str.strip()
    )

    df["uf"] = (
        df["uf"]
        .fillna("")
        .astype(str)
        .str.upper()
        .str.strip()
    )

    df["origem"] = "Fora do Ceará"

    df.loc[
        df["uf"] == "CE",
        "origem"
    ] = "Outro município do Ceará"

    df.loc[
        (
            df["uf"] == "CE"
        )
        &
        (
            df["municipio_empresa"] ==
            df["municipio_contratante"]
        ),
        "origem"
    ] = "Próprio município"

    resultado = (
        df.groupby("origem", as_index=False)["valor_vencedor"]
        .sum()
    )

    fig = px.pie(
        resultado,
        names="origem",
        values="valor_vencedor",
        title="Distribuição do valor contratado por origem geográfica"
    )

    return fig


# ============================================================
# 14. VALOR DAS DOTAÇÕES POR NATUREZA DA DESPESA
# ============================================================

def grafico_valor_por_natureza(dotacoes):

    df = dotacoes.copy()

    df["valor_dotacao"] = pd.to_numeric(
        df["valor_dotacao"],
        errors="coerce"
    ).fillna(0)

    resultado = (
        df.groupby(
            "categoria_despesa",
            as_index=False
        )["valor_dotacao"]
        .sum()
        .rename(columns={
            "valor_dotacao": "valor"
        })
        .sort_values(
            "valor",
            ascending=False
        )
    )

    fig = px.bar(
        resultado,
        x="categoria_despesa",
        y="valor",
        title="Valor das dotações por natureza da despesa",
        labels={
            "categoria_despesa": "Natureza da despesa",
            "valor": "Valor da dotação (R$)"
        },
        text_auto=".2s"
    )

    return fig


# ============================================================
# 15. PERCENTUAL DAS DOTAÇÕES POR NATUREZA
# ============================================================

def grafico_percentual_por_natureza(dotacoes):

    df = dotacoes.copy()

    df["valor_dotacao"] = pd.to_numeric(
        df["valor_dotacao"],
        errors="coerce"
    ).fillna(0)

    resultado = (
        df.groupby(
            "categoria_despesa",
            as_index=False
        )["valor_dotacao"]
        .sum()
    )

    fig = px.pie(
        resultado,
        names="categoria_despesa",
        values="valor_dotacao",
        title="Distribuição das dotações por natureza da despesa"
    )

    return fig


# ============================================================
# 16. VALOR DE MPEs POR NATUREZA
# ============================================================

def grafico_valor_mpe_por_natureza(
    itens,
    empresas
):

    df = itens.merge(
        empresas[[
            "cnpj",
            "classificacao_mpe"
        ]],
        left_on="cnpj_vencedor",
        right_on="cnpj",
        how="left"
    )

    df = df.drop_duplicates(subset=["id_item"])

    df["valor_vencedor"] = pd.to_numeric(
        df["valor_vencedor"],
        errors="coerce"
    ).fillna(0)

    df = df[
        df["classificacao_mpe"] == "MPE"
    ]

    # Este gráfico só pode ser feito corretamente
    # se o item possuir uma natureza de despesa
    # diretamente relacionada.
    if "categoria_despesa" not in df.columns:
        return None

    resultado = (
        df.groupby(
            "categoria_despesa",
            as_index=False
        )["valor_vencedor"]
        .sum()
        .rename(columns={
            "valor_vencedor": "valor"
        })
    )

    fig = px.bar(
        resultado,
        x="categoria_despesa",
        y="valor",
        title="Valor contratado com MPEs por natureza da despesa",
        labels={
            "categoria_despesa": "Natureza da despesa",
            "valor": "Valor contratado (R$)"
        },
        text_auto=".2s"
    )

    fig.update_traces(
        textposition="inside",
        textinfo="percent+label"
    )

    return fig
