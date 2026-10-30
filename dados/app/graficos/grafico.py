
#Gráficos do projeto MPE — nova ingestão.

from __future__ import annotations

import pandas as pd
import plotly.express as px
import plotly.graph_objects as go

CORES_PORTE = {
    "ME": "#2563EB",
    "EPP": "#16A34A",
    "DEMAIS": "#64748B",
    "OUTROS": "#64748B",
    "NÃO INFORMADO": "#D97706",
    "NAO INFORMADO": "#D97706",
}
CORES_CLASSIFICACAO = {
    "MPE": "#16A34A",
    "OUTROS": "#64748B",
    "DEMAIS": "#64748B",
    "NÃO INFORMADO": "#D97706",
    "NAO INFORMADO": "#D97706",
}


def _validar(df, colunas, nome="DataFrame"):
    if not isinstance(df, pd.DataFrame):
        raise TypeError(f"{nome} precisa ser um pandas.DataFrame.")
    faltantes = [c for c in colunas if c not in df.columns]
    if faltantes:
        raise ValueError(
            f"{nome}: faltam {faltantes}. Colunas recebidas: {list(df.columns)}"
        )


def aplicar_estilo(fig, titulo=None, subtitulo=None):
    """Aplica o padrão visual comum a todos os gráficos."""
    titulo = titulo or fig.layout.title.text or ""
    if subtitulo:
        titulo += f"<br><sup>{subtitulo}</sup>"
    fig.update_layout(
        template="plotly_white",
        title={"text": titulo, "x": 0.02, "xanchor": "left",
               "font": {"family": "Arial", "size": 19, "color": "#1F2937"}},
        font={"family": "Arial", "size": 12, "color": "#1F2937"},
        paper_bgcolor="white",
        plot_bgcolor="white",
        margin={"l": 55, "r": 30, "t": 85, "b": 55},
        legend_title_text="",
    )
    fig.update_xaxes(showgrid=False, zeroline=False, linecolor="#E5E7EB")
    fig.update_yaxes(showgrid=True, gridcolor="#E5E7EB", zeroline=False)
    return fig


def _vazio(titulo):
    fig = go.Figure()
    fig.add_annotation(
        text="Não há dados para os filtros selecionados.",
        x=.5, y=.5, xref="paper", yref="paper", showarrow=False
    )
    fig.update_xaxes(visible=False)
    fig.update_yaxes(visible=False)
    return aplicar_estilo(fig, titulo)


# -------------------------- Gráficos migrados --------------------------

def grafico_valor_por_porte(df):
    """Espera: porte, valor_pago (valores já agregados pela análise)."""
    _validar(df, ["porte", "valor_pago"], "df_porte")
    if df.empty:
        return _vazio("Valor pago por porte empresarial")
    fig = px.bar(
        df, x="porte", y="valor_pago", color="porte",
        color_discrete_map=CORES_PORTE, text_auto=".2s",
        labels={"porte": "Porte da empresa", "valor_pago": "Valor pago (R$)"},
        title="Valor pago por porte empresarial",
    )
    fig.update_layout(showlegend=False)
    fig.update_traces(hovertemplate="%{x}<br>Valor pago: R$ %{y:,.2f}<extra></extra>")
    return aplicar_estilo(fig)


def grafico_percentual_valor_por_porte(df):
    """Espera: porte, percentual_valor. Percentuais vêm da análise."""
    _validar(df, ["porte", "percentual_valor"], "df_porte")
    if df.empty:
        return _vazio("Participação do valor pago por porte")
    fig = px.pie(
        df, names="porte", values="percentual_valor", hole=.42,
        color="porte", color_discrete_map=CORES_PORTE,
        title="Participação do valor pago por porte empresarial",
    )
    fig.update_traces(textposition="inside", texttemplate="%{label}<br>%{value:.1f}%")
    return aplicar_estilo(fig)


def grafico_valor_mpe_vs_demais(df):
    """Espera: classificacao_mpe, valor_pago."""
    _validar(df, ["classificacao_mpe", "valor_pago"], "df_classificacao")
    if df.empty:
        return _vazio("Valor pago: MPEs x demais empresas")
    fig = px.bar(
        df, x="classificacao_mpe", y="valor_pago", color="classificacao_mpe",
        color_discrete_map=CORES_CLASSIFICACAO, text_auto=".2s",
        labels={"classificacao_mpe": "Classificação", "valor_pago": "Valor pago (R$)"},
        title="Valor pago: MPEs x demais empresas",
    )
    fig.update_layout(showlegend=False)
    return aplicar_estilo(fig)


def grafico_quantidade_fornecedores_por_porte(df):
    """Espera: porte, quantidade_fornecedores (CNPJs distintos)."""
    _validar(df, ["porte", "quantidade_fornecedores"], "df_fornecedores")
    if df.empty:
        return _vazio("Quantidade de fornecedores por porte")
    fig = px.bar(
        df, x="porte", y="quantidade_fornecedores", color="porte",
        color_discrete_map=CORES_PORTE, text_auto=True,
        labels={"porte": "Porte", "quantidade_fornecedores": "Fornecedores"},
        title="Quantidade de fornecedores por porte",
    )
    fig.update_layout(showlegend=False)
    return aplicar_estilo(fig)


def grafico_valor_medio_por_fornecedor(df):
    """Espera: porte, valor_medio_pago; média calculada por CNPJ na análise."""
    _validar(df, ["porte", "valor_medio_pago"], "df_fornecedores")
    if df.empty:
        return _vazio("Valor médio pago por fornecedor")
    fig = px.bar(
        df, x="porte", y="valor_medio_pago", color="porte",
        color_discrete_map=CORES_PORTE, text_auto=".2s",
        labels={"porte": "Porte", "valor_medio_pago": "Valor médio (R$)"},
        title="Valor médio pago por fornecedor",
    )
    fig.update_layout(showlegend=False)
    fig.update_traces(hovertemplate="%{x}<br>Média: R$ %{y:,.2f}<extra></extra>")
    return aplicar_estilo(fig)


def grafico_valor_mpe_por_ano(df):
    """Espera: ano_pagamento, valor_mpe."""
    _validar(df, ["ano_pagamento", "valor_mpe"], "df_mpe_anual")
    if df.empty:
        return _vazio("Valor pago às MPEs por ano")
    fig = px.line(
        df, x="ano_pagamento", y="valor_mpe", markers=True,
        labels={"ano_pagamento": "Ano", "valor_mpe": "Valor pago às MPEs (R$)"},
        title="Valor pago às MPEs por ano",
    )
    fig.update_traces(hovertemplate="Ano: %{x}<br>Valor: R$ %{y:,.2f}<extra></extra>")
    return aplicar_estilo(fig)


def grafico_evolucao_participacao_financeira_mpe(df):
    """Espera: ano_pagamento, percentual_financeiro_mpe."""
    _validar(df, ["ano_pagamento", "percentual_financeiro_mpe"], "df_mpe_anual")
    if df.empty:
        return _vazio("Participação financeira das MPEs por ano")
    fig = px.line(
        df, x="ano_pagamento", y="percentual_financeiro_mpe", markers=True,
        labels={"ano_pagamento": "Ano", "percentual_financeiro_mpe": "Participação (%)"},
        title="Participação financeira das MPEs por ano",
    )
    fig.update_yaxes(ticksuffix="%")
    return aplicar_estilo(fig)


def grafico_evolucao_participacao_empresas_mpe(df):
    """Espera: ano_pagamento, percentual_fornecedores_mpe."""
    _validar(df, ["ano_pagamento", "percentual_fornecedores_mpe"], "df_mpe_anual")
    if df.empty:
        return _vazio("Participação das MPEs entre fornecedores")
    fig = px.line(
        df, x="ano_pagamento", y="percentual_fornecedores_mpe", markers=True,
        labels={"ano_pagamento": "Ano", "percentual_fornecedores_mpe": "Fornecedores MPE (%)"},
        title="Participação das MPEs entre os fornecedores por ano",
    )
    fig.update_yaxes(ticksuffix="%")
    return aplicar_estilo(fig)


def grafico_valor_por_origem_geografica(df):
    """Espera: origem, valor_pago."""
    _validar(df, ["origem", "valor_pago"], "df_origem")
    if df.empty:
        return _vazio("Valor pago por origem geográfica")
    base = df.sort_values("valor_pago")
    fig = px.bar(
        base, x="valor_pago", y="origem", orientation="h", text_auto=".2s",
        labels={"origem": "Origem do fornecedor", "valor_pago": "Valor pago (R$)"},
        title="Valor pago por origem geográfica do fornecedor",
    )
    fig.update_traces(hovertemplate="%{y}<br>Valor: R$ %{x:,.2f}<extra></extra>")
    return aplicar_estilo(fig)


def grafico_percentual_por_origem_geografica(df):
    """Espera: origem, percentual_valor."""
    _validar(df, ["origem", "percentual_valor"], "df_origem")
    if df.empty:
        return _vazio("Participação por origem geográfica")
    fig = px.pie(
        df, names="origem", values="percentual_valor", hole=.4,
        title="Participação do valor pago por origem geográfica",
    )
    fig.update_traces(textposition="inside", texttemplate="%{label}<br>%{value:.1f}%")
    return aplicar_estilo(fig)


# ------------------------------ Backlog P0 ----------------------------

def grafico_valor_mpe_por_natureza(df):
    """GRA-02. Espera: categoria_despesa, valor_pago_mpe."""
    _validar(df, ["categoria_despesa", "valor_pago_mpe"], "df_natureza")
    if df.empty:
        return _vazio("Valor pago às MPEs por natureza da despesa")
    base = df.sort_values("valor_pago_mpe")
    fig = px.bar(
        base, x="valor_pago_mpe", y="categoria_despesa", orientation="h",
        text_auto=".2s",
        labels={"categoria_despesa": "Natureza", "valor_pago_mpe": "Valor pago às MPEs (R$)"},
        title="Valor pago às MPEs por natureza da despesa",
    )
    return aplicar_estilo(fig)


def grafico_natureza_por_porte_100(df):
    """GRA-03. Espera: categoria_despesa, porte, percentual (por natureza)."""
    _validar(df, ["categoria_despesa", "porte", "percentual"], "df_natureza_porte")
    if df.empty:
        return _vazio("Participação dos portes por natureza da despesa")
    fig = px.bar(
        df, x="categoria_despesa", y="percentual", color="porte",
        barmode="stack", color_discrete_map=CORES_PORTE,
        labels={"categoria_despesa": "Natureza", "percentual": "Participação (%)"},
        title="Participação dos portes em cada natureza da despesa",
    )
    fig.update_yaxes(range=[0, 100], ticksuffix="%")
    return aplicar_estilo(fig)


def grafico_evolucao_mensal_mpe_demais(df):
    """GRA-04. Espera: ano_pagamento, mes_pagamento, classificacao_mpe, valor_pago."""
    _validar(df, ["ano_pagamento", "mes_pagamento", "classificacao_mpe", "valor_pago"], "df_mensal")
    if df.empty:
        return _vazio("Evolução mensal: MPEs x demais empresas")
    base = df.copy()
    base["competencia"] = (
        base["ano_pagamento"].astype(str) + "-"
        + base["mes_pagamento"].astype(str).str.zfill(2)
    )
    fig = px.line(
        base, x="competencia", y="valor_pago", color="classificacao_mpe",
        color_discrete_map=CORES_CLASSIFICACAO, markers=True,
        labels={"competencia": "Mês", "valor_pago": "Valor pago (R$)",
                "classificacao_mpe": "Classificação"},
        title="Evolução mensal dos pagamentos: MPEs x demais empresas",
    )
    return aplicar_estilo(fig)


# ------------------------------ Backlog P1 ----------------------------

def grafico_valor_acumulado_anual(df):
    """GRA-06. Espera: data_pagamento (ou competencia), valor_pago_acumulado."""
    eixo = "data_pagamento" if "data_pagamento" in df.columns else "competencia"
    _validar(df, [eixo, "valor_pago_acumulado"], "df_anual")
    if df.empty:
        return _vazio("Evolução acumulada dos pagamentos")
    fig = px.area(
        df, x=eixo, y="valor_pago_acumulado",
        labels={eixo: "Período", "valor_pago_acumulado": "Valor acumulado (R$)"},
        title="Evolução acumulada dos pagamentos",
    )
    return aplicar_estilo(fig)


def grafico_mapa_calor_mes_natureza(df):
    """GRA-07. Espera: mes_pagamento, categoria_despesa, valor_pago."""
    _validar(df, ["mes_pagamento", "categoria_despesa", "valor_pago"], "df_calor")
    if df.empty:
        return _vazio("Mapa de calor: mês x natureza")
    matriz = df.pivot_table(
        index="categoria_despesa", columns="mes_pagamento",
        values="valor_pago", aggfunc="sum", fill_value=0,
    )
    fig = px.imshow(
        matriz, aspect="auto",
        labels={"x": "Mês", "y": "Natureza", "color": "Valor pago (R$)"},
        title="Distribuição mensal dos pagamentos por natureza",
    )
    return aplicar_estilo(fig)


def grafico_ranking_orgao_participacao_mpe(df):
    """GRA-08. Espera: nome_orgao, percentual_mpe."""
    _validar(df, ["nome_orgao", "percentual_mpe"], "df_orgaos")
    if df.empty:
        return _vazio("Ranking de órgãos por participação das MPEs")
    fig = px.bar(
        df.sort_values("percentual_mpe"), x="percentual_mpe", y="nome_orgao",
        orientation="h", text_auto=".1f",
        labels={"nome_orgao": "Órgão", "percentual_mpe": "Participação MPE (%)"},
        title="Ranking de órgãos por participação financeira das MPEs",
    )
    fig.update_xaxes(ticksuffix="%")
    return aplicar_estilo(fig)


def grafico_pareto_fornecedores(df):
    """GRA-09. Espera: razao_social, valor_pago, percentual_acumulado."""
    _validar(df, ["razao_social", "valor_pago", "percentual_acumulado"], "df_pareto")
    if df.empty:
        return _vazio("Pareto de fornecedores")
    fig = go.Figure()
    fig.add_bar(x=df["razao_social"], y=df["valor_pago"], name="Valor pago")
    fig.add_scatter(
        x=df["razao_social"], y=df["percentual_acumulado"],
        name="Percentual acumulado", yaxis="y2", mode="lines+markers",
    )
    fig.update_layout(
        title="Pareto dos fornecedores por valor pago",
        yaxis={"title": "Valor pago (R$)", "tickprefix": "R$ "},
        yaxis2={"title": "Acumulado", "overlaying": "y", "side": "right",
                "range": [0, 100], "ticksuffix": "%"},
        xaxis_tickangle=-45,
    )
    return aplicar_estilo(fig)


def grafico_distribuicao_prazo_pagamento(df):
    """GRA-10. Espera: faixa_prazo, quantidade_pagamentos."""
    _validar(df, ["faixa_prazo", "quantidade_pagamentos"], "df_prazos")
    if df.empty:
        return _vazio("Distribuição dos prazos de pagamento")
    fig = px.bar(
        df, x="faixa_prazo", y="quantidade_pagamentos", text_auto=True,
        labels={"faixa_prazo": "Faixa de prazo",
                "quantidade_pagamentos": "Quantidade de pagamentos"},
        title="Distribuição dos prazos de pagamento",
    )
    return aplicar_estilo(fig)


def grafico_fluxo_empenhado_pago_estornado(df):
    """GRA-11. Espera: etapa, valor (totais conciliados pela análise)."""
    _validar(df, ["etapa", "valor"], "df_fluxo")
    if df.empty:
        return _vazio("Fluxo: empenhado, pago e estornado")
    fig = px.bar(
        df, x="etapa", y="valor", text_auto=".2s",
        labels={"etapa": "Etapa", "valor": "Valor (R$)"},
        title="Fluxo financeiro: empenhado, pago e estornado",
    )
    return aplicar_estilo(fig)


def grafico_origem_local_ceara_outros_estados(df):
    """GRA-12. Espera: origem_resumida, valor_pago."""
    _validar(df, ["origem_resumida", "valor_pago"], "df_origem")
    if df.empty:
        return _vazio("Origem dos fornecedores")
    fig = px.bar(
        df, x="origem_resumida", y="valor_pago", color="origem_resumida",
        text_auto=".2s",
        labels={"origem_resumida": "Origem", "valor_pago": "Valor pago (R$)"},
        title="Valor pago: fornecedores locais, do Ceará e de outros estados",
    )
    fig.update_layout(showlegend=False)
    return aplicar_estilo(fig)


def grafico_variacao_anual_mpe(df):
    """GRA-17. Espera: ano_pagamento, variacao_percentual."""
    _validar(df, ["ano_pagamento", "variacao_percentual"], "df_variacao")
    if df.empty:
        return _vazio("Variação anual do valor pago às MPEs")
    base = df.copy()
    base["resultado"] = base["variacao_percentual"].ge(0).map(
        {True: "Crescimento", False: "Redução"}
    )
    fig = px.bar(
        base, x="ano_pagamento", y="variacao_percentual", color="resultado",
        color_discrete_map={"Crescimento": "#16A34A", "Redução": "#DC2626"},
        labels={"ano_pagamento": "Ano", "variacao_percentual": "Variação (%)"},
        title="Variação anual do valor pago às MPEs",
    )
    fig.update_yaxes(ticksuffix="%")
    return aplicar_estilo(fig)


def grafico_faixas_valor_por_porte(df):
    """GRA-18. Espera: faixa_valor, porte, quantidade_fornecedores."""
    _validar(df, ["faixa_valor", "porte", "quantidade_fornecedores"], "df_faixas")
    if df.empty:
        return _vazio("Faixas de valor por porte empresarial")
    fig = px.bar(
        df, x="faixa_valor", y="quantidade_fornecedores", color="porte",
        barmode="group", color_discrete_map=CORES_PORTE,
        labels={"faixa_valor": "Faixa de valor",
                "quantidade_fornecedores": "Fornecedores", "porte": "Porte"},
        title="Quantidade de fornecedores por faixa de valor e porte",
    )
    return aplicar_estilo(fig)


def grafico_cnae_por_porte(df):
    """GRA-19. Espera: cnae_divisao, porte, valor_pago."""
    _validar(df, ["cnae_divisao", "porte", "valor_pago"], "df_cnae")
    if df.empty:
        return _vazio("Setores CNAE por porte empresarial")
    fig = px.bar(
        df, x="cnae_divisao", y="valor_pago", color="porte",
        barmode="group", color_discrete_map=CORES_PORTE,
        labels={"cnae_divisao": "Divisão CNAE", "valor_pago": "Valor pago (R$)",
                "porte": "Porte"},
        title="Valor pago por setor CNAE e porte empresarial",
    )
    return aplicar_estilo(fig)


def montar_catalogo_graficos(dados: dict) -> dict[str, go.Figure]:
    """
    Monta figuras para as chaves disponíveis no dicionário de DataFrames.

    Chaves esperadas: porte, classificacao, fornecedores_porte,
    fornecedores_media, mpe_anual, origem, origem_percentual,
    natureza_mpe, natureza_porte, mensal, anual_acumulado,
    calor_mes_natureza, orgaos, pareto, prazos, fluxo,
    origem_resumida, variacao_anual, faixas_valor e cnae.
    """
    catalogo = {
        "valor_por_porte": ("porte", grafico_valor_por_porte),
        "percentual_valor_por_porte": ("porte", grafico_percentual_valor_por_porte),
        "valor_mpe_vs_demais": ("classificacao", grafico_valor_mpe_vs_demais),
        "quantidade_fornecedores_por_porte": ("fornecedores_porte", grafico_quantidade_fornecedores_por_porte),
        "valor_medio_por_fornecedor": ("fornecedores_media", grafico_valor_medio_por_fornecedor),
        "valor_mpe_por_ano": ("mpe_anual", grafico_valor_mpe_por_ano),
        "participacao_financeira_mpe": ("mpe_anual", grafico_evolucao_participacao_financeira_mpe),
        "participacao_fornecedores_mpe": ("mpe_anual", grafico_evolucao_participacao_empresas_mpe),
        "valor_por_origem": ("origem", grafico_valor_por_origem_geografica),
        "percentual_por_origem": ("origem_percentual", grafico_percentual_por_origem_geografica),
        "valor_mpe_por_natureza": ("natureza_mpe", grafico_valor_mpe_por_natureza),
        "natureza_por_porte": ("natureza_porte", grafico_natureza_por_porte_100),
        "evolucao_mensal": ("mensal", grafico_evolucao_mensal_mpe_demais),
        "valor_acumulado": ("anual_acumulado", grafico_valor_acumulado_anual),
        "calor_mes_natureza": ("calor_mes_natureza", grafico_mapa_calor_mes_natureza),
        "ranking_orgaos": ("orgaos", grafico_ranking_orgao_participacao_mpe),
        "pareto_fornecedores": ("pareto", grafico_pareto_fornecedores),
        "prazo_pagamento": ("prazos", grafico_distribuicao_prazo_pagamento),
        "fluxo_financeiro": ("fluxo", grafico_fluxo_empenhado_pago_estornado),
        "origem_resumida": ("origem_resumida", grafico_origem_local_ceara_outros_estados),
        "variacao_anual_mpe": ("variacao_anual", grafico_variacao_anual_mpe),
        "faixas_valor_porte": ("faixas_valor", grafico_faixas_valor_por_porte),
        "cnae_por_porte": ("cnae", grafico_cnae_por_porte),
    }
    return {
        nome: funcao(dados[chave])
        for nome, (chave, funcao) in catalogo.items()
        if chave in dados and dados[chave] is not None
    }

