"""
Gráficos (plotly) da despesa paga a MPEs.

Nenhum gráfico calcula dados nem recebe dados da limpeza (RN-09): cada um
consome análises (app/analise/analise.py) por meio de `ler`, uma função
ler(nome_da_analise, **parametros) -> DataFrame que quem chama fornece (a rota
usa uma versão com cache; "kpis" devolve o dict de calcular_kpis).

    construir("valor-por-porte", ler, subtitulo)  ->  go.Figure

GRAFICOS é o catálogo: título e descrição de cada gráfico (rota /graficos).
Todos seguem o mesmo padrão visual (GRA-00): cores fixas por porte e natureza,
valores em R$ com separador brasileiro e a ressalva do porte cadastral atual.
"""
import inspect
import re
from datetime import date

import pandas as pd
import plotly.express as px
import plotly.graph_objects as go
from plotly.subplots import make_subplots

# ============================================================
# 1. PADRÃO VISUAL (GRA-00)
# ============================================================

CORES_PORTE = {"ME": "#2a9d8f", "EPP": "#8ab17d", "DEMAIS": "#e76f51", "NÃO INFORMADO": "#9aa0a6"}
CORES_CLASSIFICACAO = {"MPE": "#2a9d8f", "OUTROS": "#e76f51", "NÃO INFORMADO": "#9aa0a6"}
CORES_ORIGEM = {"LOCAL": "#264653", "CEARÁ": "#2a9d8f", "OUTRA UF": "#e9c46a", "NÃO INFORMADO": "#9aa0a6"}
NOTA_PORTE = "Porte pelo cadastro atual (OpenCNPJ), não o da data do pagamento."
COR_DESTAQUE = "#264653"


class GraficoIndisponivel(Exception):
    """O recorte não tem dados suficientes para este gráfico (a rota responde 404)."""


def brl(valor) -> str:
    """R$ 1.234,56 (separador brasileiro)."""
    return f"R$ {valor:,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")


def _estilo(fig: go.Figure, titulo: str, subtitulo: str) -> go.Figure:
    fig.update_layout(
        title={"text": f"{titulo}<br><sup>{subtitulo}</sup>", "x": 0.01},
        template="plotly_white", separators=",.", font={"family": "Inter, Arial, sans-serif"},
        margin={"l": 70, "r": 30, "t": 90, "b": 70}, legend_title_text="",
    )
    fig.add_annotation(text=NOTA_PORTE, xref="paper", yref="paper", x=0, y=-0.18, showarrow=False,
                       font={"size": 10, "color": "#6b7280"}, xanchor="left")
    return fig


def _dinheiro(fig: go.Figure, eixo: str = "y") -> go.Figure:
    getattr(fig, f"update_{eixo}axes")(tickprefix="R$ ", tickformat=",.0f")
    return fig


def _vazio(df: pd.DataFrame, mensagem: str = "Sem dados para o filtro informado.") -> None:
    if df.empty:
        raise GraficoIndisponivel(mensagem)


def _barras(df, x, y, titulo_x, titulo_y, cores=None, cor=None, **kw) -> go.Figure:
    fig = px.bar(df, x=x, y=y, color=cor, color_discrete_map=cores, labels={x: titulo_x, y: titulo_y},
                 text=[brl(v) for v in df[y]] if y.startswith("valor") and cor is None else None, **kw)
    return fig


def _pizza(df, nomes, valores, cores=None) -> go.Figure:
    return px.pie(df, names=nomes, values=valores, color=nomes, color_discrete_map=cores, hole=0.35)


# ============================================================
# 2. GRÁFICOS SOBRE PORTE E MPE (migrados: GRA-01)
# ============================================================

def valor_por_porte(ler):
    df = ler("porte")
    fig = _barras(df, "porte", "valor_pago", "Porte da empresa", "Valor pago (R$)", cores=CORES_PORTE, cor="porte")
    return _dinheiro(fig).update_layout(showlegend=False)


def percentual_valor_por_porte(ler):
    return _pizza(ler("porte").query("valor_pago > 0"), "porte", "valor_pago", CORES_PORTE)


def mpe_vs_demais(ler):
    df = ler("porte", por="classificacao")
    fig = _barras(df, "classificacao_mpe", "valor_pago", "Classificação", "Valor pago (R$)", cores=CORES_CLASSIFICACAO,
                  cor="classificacao_mpe")
    return _dinheiro(fig).update_layout(showlegend=False)


def empresas_por_porte(ler):
    fig = px.bar(ler("porte"), x="porte", y="qtd_fornecedores", color="porte", color_discrete_map=CORES_PORTE,
                 labels={"porte": "Porte da empresa", "qtd_fornecedores": "Fornecedores pagos"}, text="qtd_fornecedores")
    return fig.update_layout(showlegend=False)


def percentual_empresas_por_porte(ler):
    return _pizza(ler("porte").query("qtd_fornecedores > 0"), "porte", "qtd_fornecedores", CORES_PORTE)


def me_vs_epp(ler):
    df = ler("porte").query("porte in ['ME', 'EPP']")
    fig = _barras(df, "porte", "valor_pago", "Porte", "Valor pago (R$)", cores=CORES_PORTE, cor="porte")
    return _dinheiro(fig).update_layout(showlegend=False)


def valor_medio_por_empresa(ler):
    df = ler("porte").query("qtd_fornecedores > 0").assign()
    df["valor_medio"] = df["valor_pago"] / df["qtd_fornecedores"]
    fig = px.bar(df, x="porte", y="valor_medio", color="porte", color_discrete_map=CORES_PORTE,
                 labels={"porte": "Porte da empresa", "valor_medio": "Valor pago por fornecedor (R$)"},
                 text=[brl(v) for v in df["valor_medio"]])
    return _dinheiro(fig).update_layout(showlegend=False)


def valor_mpe_por_ano(ler):
    df = ler("anual")
    _vazio(df)
    fig = px.bar(df, x="ano", y="valor_mpe", labels={"ano": "Ano do pagamento", "valor_mpe": "Valor pago às MPEs (R$)"},
                 text=[brl(v) for v in df["valor_mpe"]], color_discrete_sequence=[CORES_CLASSIFICACAO["MPE"]])
    return _dinheiro(fig).update_xaxes(type="category")


def evolucao_share_mpe(ler):
    df = ler("anual")
    _vazio(df)
    fig = px.line(df, x="ano", y="share_mpe", markers=True, labels={"ano": "Ano do pagamento", "share_mpe": "Share financeiro MPE (%)"},
                  color_discrete_sequence=[CORES_CLASSIFICACAO["MPE"]])
    return fig.update_xaxes(type="category").update_yaxes(ticksuffix="%", rangemode="tozero")


def evolucao_participacao_empresas_mpe(ler):
    df = ler("anual")
    _vazio(df)
    fig = px.line(df, x="ano", y="share_fornecedores_mpe", markers=True,
                  labels={"ano": "Ano do pagamento", "share_fornecedores_mpe": "Fornecedores MPE (%)"},
                  color_discrete_sequence=[CORES_CLASSIFICACAO["MPE"]])
    return fig.update_xaxes(type="category").update_yaxes(ticksuffix="%", rangemode="tozero")


def crescimento_mpe(ler):
    df = ler("anual").dropna(subset=["variacao_pp_share_mpe"])
    _vazio(df, "O crescimento exige pelo menos 2 exercícios.")
    fig = px.bar(df, x="ano", y="variacao_pp_share_mpe", labels={"ano": "Ano do pagamento", "variacao_pp_share_mpe": "Variação do share MPE (p.p.)"},
                 color_discrete_sequence=[COR_DESTAQUE])
    return fig.update_xaxes(type="category")


def valor_por_origem(ler):
    df = ler("origem")
    fig = _barras(df, "origem", "valor_pago", "Origem do fornecedor", "Valor pago (R$)", cores=CORES_ORIGEM, cor="origem")
    return _dinheiro(fig).update_layout(showlegend=False)


def percentual_por_origem(ler):
    return _pizza(ler("origem").query("valor_pago > 0"), "origem", "valor_pago", CORES_ORIGEM)


def valor_por_natureza(ler):
    df = ler("natureza").sort_values("valor_pago", ascending=False)
    fig = px.bar(df, x="categoria", y="valor_pago", labels={"categoria": "Natureza da despesa", "valor_pago": "Valor pago (R$)"},
                 text=[brl(v) for v in df["valor_pago"]], color_discrete_sequence=[COR_DESTAQUE])
    return _dinheiro(fig)


def percentual_por_natureza(ler):
    df = ler("natureza").query("valor_pago > 0").sort_values("percentual_total")
    fig = px.bar(df, x="percentual_total", y="categoria", orientation="h",
                 labels={"categoria": "Natureza da despesa", "percentual_total": "% do valor pago"},
                 text=[f"{p:.1f}%".replace(".", ",") for p in df["percentual_total"]], color_discrete_sequence=[COR_DESTAQUE])
    return fig.update_xaxes(ticksuffix="%")


def valor_mpe_por_natureza(ler):
    """GRA-02: liberado, pois cada natureza vem do empenho."""
    df = ler("natureza-mpe")
    df = df.assign(demais=df["valor_pago"] - df["valor_mpe"])
    longo = df.melt(id_vars="categoria", value_vars=["valor_mpe", "demais"], var_name="grupo", value_name="valor")
    longo["grupo"] = longo["grupo"].map({"valor_mpe": "MPE", "demais": "Demais"})
    fig = px.bar(longo, x="categoria", y="valor", color="grupo", barmode="group", color_discrete_map={"MPE": CORES_CLASSIFICACAO["MPE"], "Demais": CORES_CLASSIFICACAO["OUTROS"]},
                 labels={"categoria": "Natureza da despesa", "valor": "Valor pago (R$)"})
    return _dinheiro(fig)


# ============================================================
# 3. GRÁFICOS NOVOS
# ============================================================

def natureza_por_porte(ler):
    """GRA-03: composição do porte em cada natureza, ordenada pelo share MPE."""
    df = ler("natureza-porte")
    ordem = df[df["porte"].isin(["ME", "EPP"])].groupby("categoria")["percentual_dentro_natureza"].sum().sort_values().index.tolist()
    fig = px.bar(df, y="categoria", x="percentual_dentro_natureza", color="porte", orientation="h", color_discrete_map=CORES_PORTE,
                 category_orders={"categoria": ordem, "porte": list(CORES_PORTE)},
                 labels={"categoria": "Natureza da despesa", "percentual_dentro_natureza": "% do valor pago na natureza"})
    return fig.update_layout(barmode="stack").update_xaxes(ticksuffix="%", range=[0, 100])


def mensal_mpe_vs_demais(ler):
    """GRA-04: meses sem pagamento aparecem como zero; o mês corrente leva um marcador."""
    df = ler("mensal", por="classificacao").query("classificacao_mpe in ['MPE', 'OUTROS']")
    _vazio(df)
    fig = px.line(df, x="ano_mes", y="valor_pago", color="classificacao_mpe", markers=True, color_discrete_map=CORES_CLASSIFICACAO,
                  labels={"ano_mes": "Mês do pagamento", "valor_pago": "Valor pago (R$)"})
    corrente = df[df["ano_mes"] == date.today().strftime("%Y-%m")]
    if not corrente.empty:
        fig.add_trace(go.Scatter(x=corrente["ano_mes"], y=corrente["valor_pago"], mode="markers", name="Mês corrente",
                                 marker={"size": 14, "symbol": "diamond", "color": COR_DESTAQUE}))
    return _dinheiro(fig)


def cartoes_kpi(ler):
    """GRA-05: números grandes (valor, unidade e variação) para o topo do painel. Lê os KPIs de /kpis."""
    kpis = {k["chave"]: k for k in ler("kpis")["kpis"]}
    escolhidos = ["share_financeiro_mpe", "share_fornecedores_mpe", "share_pagamentos_mpe", "cobertura_cadastral"]
    fig = make_subplots(rows=1, cols=len(escolhidos), specs=[[{"type": "indicator"}] * len(escolhidos)])
    for coluna, chave in enumerate(escolhidos, start=1):
        kpi = kpis[chave]
        delta = kpi.get("detalhes", {}).get("variacao_pp")
        fig.add_trace(go.Indicator(
            mode="number+delta" if delta is not None else "number", value=kpi["valor"],
            number={"suffix": "%", "valueformat": ",.1f"}, title={"text": kpi["nome"], "font": {"size": 14}},
            delta={"reference": kpi["valor"] - delta, "suffix": " p.p.", "valueformat": ",.1f"} if delta is not None else None),
            row=1, col=coluna)
    return fig.update_layout(margin={"t": 120, "b": 90})


def area_acumulada(ler):
    """GRA-06: acumulado do exercício por porte; o fim da área é o total pago."""
    df = ler("mensal", por="porte")
    _vazio(df)
    fig = px.area(df, x="ano_mes", y="valor_acumulado", color="porte", color_discrete_map=CORES_PORTE,
                  labels={"ano_mes": "Mês do pagamento", "valor_acumulado": "Acumulado no ano (R$)"})
    return _dinheiro(fig)


def heatmap_mes_natureza(ler, modo: str = "valor"):
    """GRA-07: sazonalidade por tipo de despesa. modo="valor" (R$) ou "share" (% do mês)."""
    if modo not in ("valor", "share"):
        raise ValueError("modo deve ser 'valor' ou 'share'")
    df = ler("mensal", por="natureza")
    _vazio(df)
    tabela = df.pivot_table(index="categoria_despesa", columns="ano_mes", values="valor_pago", aggfunc="sum", fill_value=0.0)
    if modo == "share":
        tabela = tabela.div(tabela.sum(axis=0).replace(0, pd.NA), axis=1).fillna(0) * 100
    fig = px.imshow(tabela, aspect="auto", color_continuous_scale="Teal",
                    labels={"x": "Mês do pagamento", "y": "Natureza", "color": "% do mês" if modo == "share" else "R$"})
    return fig


def ranking_orgaos(ler, top: int = 10, ordem: str = "maiores"):
    """GRA-08: secretarias pelo share MPE, com o valor total como rótulo e a média do recorte como referência."""
    df = ler("orgao").dropna(subset=["share_mpe"])
    _vazio(df)
    media = df["valor_mpe"].sum() / df["valor_pago"].sum() * 100
    df = df.sort_values("share_mpe", ascending=ordem == "menores").head(int(top)).sort_values("share_mpe")
    fig = px.bar(df, x="share_mpe", y="orgao", orientation="h", text=[brl(v) for v in df["valor_pago"]],
                 labels={"share_mpe": "Share MPE (%)", "orgao": "Órgão"}, color_discrete_sequence=[CORES_CLASSIFICACAO["MPE"]])
    fig.add_vline(x=media, line_dash="dash", annotation_text=f"Média do recorte: {media:.1f}%")
    return fig.update_xaxes(ticksuffix="%")


def ranking_municipios(ler, top: int = 10, ordem: str = "maiores"):
    """Municípios pelo share MPE, com o valor total como rótulo e a média do recorte como referência."""
    df = ler("municipio").dropna(subset=["share_mpe"])
    _vazio(df)
    media = df["valor_mpe"].sum() / df["valor_pago"].sum() * 100
    df = df.sort_values("share_mpe", ascending=ordem == "menores").head(int(top)).sort_values("share_mpe")
    fig = px.bar(df, x="share_mpe", y="nome_municipio", orientation="h", text=[brl(v) for v in df["valor_pago"]],
                 labels={"share_mpe": "Share MPE (%)", "nome_municipio": "Município"}, color_discrete_sequence=[CORES_CLASSIFICACAO["MPE"]])
    fig.add_vline(x=media, line_dash="dash", annotation_text=f"Média do recorte: {media:.1f}%")
    return fig.update_xaxes(ticksuffix="%")


def ranking_funcao(ler, top: int = 10, ordem: str = "maiores"):
    """Funções de governo (saúde, educação, obras...) pelo share MPE."""
    df = ler("funcao").dropna(subset=["share_mpe"])
    _vazio(df)
    media = df["valor_mpe"].sum() / df["valor_pago"].sum() * 100
    df = df.sort_values("share_mpe", ascending=ordem == "menores").head(int(top)).sort_values("share_mpe")
    fig = px.bar(df, x="share_mpe", y="funcao", orientation="h", text=[brl(v) for v in df["valor_pago"]],
                 labels={"share_mpe": "Share MPE (%)", "funcao": "Função de governo"}, color_discrete_sequence=[CORES_CLASSIFICACAO["MPE"]])
    fig.add_vline(x=media, line_dash="dash", annotation_text=f"Média do recorte: {media:.1f}%")
    return fig.update_xaxes(ticksuffix="%")


def pareto_fornecedores(ler, top: int = 20):
    """GRA-09: barras por fornecedor (cor pelo porte), % acumulado e marca de 80%."""
    df = ler("fornecedores", top=top)
    _vazio(df)
    fig = make_subplots(specs=[[{"secondary_y": True}]])
    for porte, grupo in df.groupby("porte"):
        fig.add_trace(go.Bar(x=grupo["razao_social"], y=grupo["valor_pago"], name=porte,
                             marker_color=CORES_PORTE.get(porte)), secondary_y=False)
    fig.add_trace(go.Scatter(x=df["razao_social"], y=df["percentual_acumulado"], name="% acumulado", mode="lines+markers",
                             line={"color": COR_DESTAQUE}), secondary_y=True)
    fig.add_hline(y=80, line_dash="dash", secondary_y=True, annotation_text="80%")
    fig.update_xaxes(categoryorder="array", categoryarray=df["razao_social"].tolist(), tickangle=-45)
    fig.update_yaxes(title_text="Valor pago (R$)", tickprefix="R$ ", tickformat=",.0f", secondary_y=False)
    return fig.update_yaxes(title_text="% acumulado", ticksuffix="%", range=[0, 105], secondary_y=True)


def prazo_pagamento(ler):
    """GRA-10: tempo entre o empenho e o pagamento, por porte (caixa pelos quartis; a mediana é anotada)."""
    df = ler("prazo", por="porte")
    _vazio(df)
    fig = go.Figure()
    for _, linha in df.iterrows():
        fig.add_trace(go.Box(name=linha["grupo"], q1=[linha["p25_dias"]], median=[linha["mediana_dias"]], q3=[linha["p75_dias"]],
                             lowerfence=[linha["min_dias"]], upperfence=[linha["p90_dias"]], marker_color=CORES_PORTE.get(linha["grupo"])))
        fig.add_annotation(x=linha["grupo"], y=linha["mediana_dias"], text=f"mediana {linha['mediana_dias']:.0f} d", showarrow=False, xshift=55)
    return fig.update_layout(yaxis_title="Dias entre empenho e pagamento", showlegend=False)


def empenhado_pago_estornado(ler):
    """GRA-11: execução financeira por porte. Os valores conferem com o relatório da limpeza."""
    execucao = ler("execucao", por="porte").set_index("grupo")
    estornos = ler("estornos", por="porte").set_index("grupo")
    portes = [p for p in CORES_PORTE if p in execucao.index or p in estornos.index]
    _vazio(pd.DataFrame(portes))
    fig = go.Figure([
        go.Bar(name="Empenhado", x=portes, y=[execucao["valor_empenhado"].get(p, 0) for p in portes]),
        go.Bar(name="Pago (líquido)", x=portes, y=[execucao["valor_pago"].get(p, 0) for p in portes]),
        go.Bar(name="Estornado", x=portes, y=[estornos["valor_estornado"].get(p, 0) for p in portes]),
    ])
    return _dinheiro(fig).update_layout(barmode="group", xaxis_title="Porte da empresa")


def origem_por_porte(ler):
    """GRA-12: origem do fornecedor (local, Ceará, outras UFs) empilhada por porte."""
    df = ler("origem-por-porte")
    fig = px.bar(df, x="origem", y="valor_pago", color="porte", color_discrete_map=CORES_PORTE,
                 category_orders={"origem": list(CORES_ORIGEM), "porte": list(CORES_PORTE)},
                 labels={"origem": "Origem do fornecedor", "valor_pago": "Valor pago (R$)"})
    return _dinheiro(fig).update_layout(barmode="stack")


def origem_municipios(ler, top: int = 15):
    """GRA-13: municípios cearenses onde estão os fornecedores. (Versão em barras: o mapa exige um GeoJSON do IBGE no repositório.)"""
    df = ler("origem-municipio").dropna(subset=["ibge_empresa"]).head(int(top))
    _vazio(df)
    fig = px.bar(df.sort_values("valor_pago"), x="valor_pago", y="municipio_empresa", orientation="h", color_discrete_sequence=[CORES_ORIGEM["CEARÁ"]],
                 labels={"valor_pago": "Valor pago (R$)", "municipio_empresa": "Município do fornecedor"})
    return _dinheiro(fig, "x")


def treemap_naturezas(ler, top: int = 10):
    """GRA-14: tamanho = valor pago; cor = MPE (verde) ou demais (laranja). Natureza -> principais fornecedores."""
    df = ler("natureza-fornecedores", top=top)
    _vazio(df)
    df = df.assign(grupo=df["classificacao_mpe"].map({"MPE": "MPE", "OUTROS": "Demais"}).fillna("Não informado"))
    return px.treemap(df, path=["categoria", "razao_social"], values="valor_pago", color="grupo",
                      color_discrete_map={"MPE": CORES_CLASSIFICACAO["MPE"], "Demais": CORES_CLASSIFICACAO["OUTROS"], "Não informado": CORES_PORTE["NÃO INFORMADO"], "(?)": "#d9d9d9"})


def sankey_orgao_natureza_porte(ler, top: int = 8):
    """GRA-15: do órgão à natureza e ao porte do fornecedor. Órgãos pequenos entram em "Outros"."""
    df = ler("fluxo", top=top).query("valor_pago > 0")
    _vazio(df)
    nos = list(dict.fromkeys([*df["orgao"], *df["categoria"], *df["porte"]]))
    indice = {nome: i for i, nome in enumerate(nos)}
    ligacoes = pd.concat([
        df.groupby(["orgao", "categoria"], as_index=False)["valor_pago"].sum().set_axis(["origem", "destino", "valor"], axis=1),
        df.groupby(["categoria", "porte"], as_index=False)["valor_pago"].sum().set_axis(["origem", "destino", "valor"], axis=1),
    ])
    return go.Figure(go.Sankey(
        node={"label": nos, "pad": 15},
        link={"source": ligacoes["origem"].map(indice), "target": ligacoes["destino"].map(indice), "value": ligacoes["valor"]}))


def multiplos_por_natureza(ler, eixo_y_compartilhado: bool = True):
    """GRA-16: sete mini-séries mensais, uma por natureza, em grade 4x2."""
    df = ler("mensal", por="natureza")
    _vazio(df)
    naturezas = sorted(df["categoria_despesa"].unique())
    fig = make_subplots(rows=4, cols=2, subplot_titles=naturezas, shared_yaxes=eixo_y_compartilhado, vertical_spacing=0.08)
    for i, natureza in enumerate(naturezas):
        grupo = df[df["categoria_despesa"] == natureza]
        fig.add_trace(go.Scatter(x=grupo["ano_mes"], y=grupo["valor_pago"], mode="lines", name=natureza, showlegend=False,
                                 line={"color": COR_DESTAQUE}), row=i // 2 + 1, col=i % 2 + 1)
    return fig.update_layout(height=900)


def waterfall_variacao_anual(ler):
    """GRA-17: quanto cada natureza contribuiu para a variação do valor pago às MPEs entre os dois últimos anos."""
    df = ler("natureza-ano")
    anos = sorted(df["ano"].unique())
    if len(anos) < 2:
        raise GraficoIndisponivel("O waterfall exige 2 exercícios.")
    anterior, atual = anos[-2], anos[-1]
    tabela = df.pivot_table(index="categoria", columns="ano", values="valor_mpe", aggfunc="sum", fill_value=0.0)
    delta = (tabela[atual] - tabela[anterior]).sort_values()
    return go.Figure(go.Waterfall(
        x=[f"MPE {anterior}", *delta.index, f"MPE {atual}"], y=[tabela[anterior].sum(), *delta.values, 0],
        measure=["absolute", *["relative"] * len(delta), "total"], connector={"line": {"color": "#9aa0a6"}}
    )).update_layout(yaxis_title="Valor pago às MPEs (R$)", yaxis={"tickprefix": "R$ ", "tickformat": ",.0f"})


def faixas_valor_por_porte(ler):
    """GRA-18: empenhos por faixa de valor e porte; as faixas até R$ 80 mil são destacadas."""
    df = ler("faixas-valor")
    _vazio(df)
    ordem = list(dict.fromkeys(df["faixa"]))
    fig = px.bar(df, x="faixa", y="qtd_empenhos", color="porte", barmode="group", color_discrete_map=CORES_PORTE,
                 category_orders={"faixa": ordem, "porte": list(CORES_PORTE)}, labels={"faixa": "Valor do empenho", "qtd_empenhos": "Empenhos"})
    ate_80 = sum(1 for f in ordem if df.loc[df["faixa"] == f, "ate_80_mil"].any())
    if ate_80:
        fig.add_vrect(x0=-0.5, x1=ate_80 - 0.5, fillcolor="#e9c46a", opacity=0.15, line_width=0, annotation_text="Até R$ 80 mil")
    return fig


def setores_cnae_por_porte(ler, top: int = 15):
    """GRA-19: principais divisões da CNAE dos fornecedores (Top N + Outros), empilhadas por porte."""
    df = ler("setor")
    _vazio(df)
    maiores = df.groupby("nome_divisao")["valor_pago"].sum().nlargest(int(top)).index
    df = df.assign(setor=df["nome_divisao"].where(df["nome_divisao"].isin(maiores), "Outros"))
    df = df.groupby(["setor", "porte"], as_index=False)["valor_pago"].sum()
    ordem = df.groupby("setor")["valor_pago"].sum().sort_values().index.tolist()
    fig = px.bar(df, x="valor_pago", y="setor", color="porte", orientation="h", color_discrete_map=CORES_PORTE,
                 category_orders={"setor": ordem}, labels={"valor_pago": "Valor pago (R$)", "setor": "Setor (divisão CNAE)"})
    return _dinheiro(fig, "x")


# ============================================================
# 4. CATÁLOGO
# ============================================================

GRAFICOS = {
    "valor-por-porte": (valor_por_porte, "Valor pago por porte", "Valor pago a cada porte de empresa (ME, EPP, Demais)."),
    "percentual-valor-por-porte": (percentual_valor_por_porte, "Distribuição do valor pago por porte", "Participação de cada porte no valor pago."),
    "mpe-vs-demais": (mpe_vs_demais, "Valor pago: MPEs x Demais", "Compara o valor pago às MPEs (ME + EPP) e às demais empresas."),
    "empresas-por-porte": (empresas_por_porte, "Fornecedores por porte", "Quantidade de CNPJs pagos em cada porte."),
    "percentual-empresas-por-porte": (percentual_empresas_por_porte, "Distribuição dos fornecedores por porte", "Participação de cada porte no número de fornecedores."),
    "me-vs-epp": (me_vs_epp, "Valor pago: ME x EPP", "Compara microempresas e empresas de pequeno porte."),
    "valor-medio-por-empresa": (valor_medio_por_empresa, "Valor pago por fornecedor", "Valor médio recebido por CNPJ em cada porte."),
    "valor-mpe-por-ano": (valor_mpe_por_ano, "Valor pago às MPEs por ano", "Total pago às MPEs em cada ano de pagamento."),
    "evolucao-share-mpe": (evolucao_share_mpe, "Evolução do share financeiro MPE", "Participação das MPEs no valor pago, ano a ano."),
    "evolucao-participacao-empresas-mpe": (evolucao_participacao_empresas_mpe, "Evolução da participação de fornecedores MPE", "Percentual de fornecedores MPE, ano a ano."),
    "crescimento-mpe": (crescimento_mpe, "Crescimento do share MPE", "Variação anual do share MPE em pontos percentuais."),
    "valor-por-origem": (valor_por_origem, "Valor pago por origem do fornecedor", "Local (mesmo município), demais municípios do Ceará e outras UFs."),
    "percentual-por-origem": (percentual_por_origem, "Distribuição do valor pago por origem", "Participação de cada faixa de origem no valor pago."),
    "valor-por-natureza": (valor_por_natureza, "Valor pago por natureza da despesa", "As 7 naturezas do levantamento, pelo valor efetivamente pago."),
    "percentual-por-natureza": (percentual_por_natureza, "Distribuição do valor pago por natureza", "Participação de cada natureza no valor pago."),
    "valor-mpe-por-natureza": (valor_mpe_por_natureza, "Valor pago por natureza: MPEs x Demais", "Em que tipo de despesa as MPEs recebem."),
    "natureza-por-porte": (natureza_por_porte, "Composição do porte em cada natureza", "Barras 100%: quem recebe em cada natureza, ordenadas pelo share MPE."),
    "mensal-mpe-vs-demais": (mensal_mpe_vs_demais, "Valor pago por mês: MPEs x Demais", "Evolução mensal; meses sem pagamento aparecem como zero."),
    "cartoes-kpi": (cartoes_kpi, "Indicadores principais", "Números grandes do topo do painel (consome /kpis)."),
    "area-acumulada": (area_acumulada, "Acumulado do ano por porte", "Valor pago acumulado no exercício, por porte."),
    "heatmap-mes-natureza": (heatmap_mes_natureza, "Mês x natureza", "Mapa de calor da sazonalidade por tipo de despesa (parâmetro modo=valor|share)."),
    "ranking-orgaos": (ranking_orgaos, "Órgãos pelo share MPE", "Secretarias que mais e menos pagam MPEs (parâmetros top e ordem=maiores|menores)."),
    "ranking-municipios": (ranking_municipios, "Municípios pelo share MPE", "Municípios que mais e menos pagam MPEs (parâmetros top e ordem=maiores|menores)."),
    "ranking-funcao": (ranking_funcao, "Funções de governo pelo share MPE", "Saúde, educação, obras... quais funções mais e menos pagam MPEs (parâmetros top e ordem=maiores|menores)."),
    "pareto-fornecedores": (pareto_fornecedores, "Concentração de fornecedores (Pareto)", "Maiores fornecedores e percentual acumulado, com a marca de 80%."),
    "prazo-pagamento": (prazo_pagamento, "Prazo de pagamento por porte", "Dias entre o empenho e o pagamento; a mediana é anotada."),
    "empenhado-pago-estornado": (empenhado_pago_estornado, "Empenhado, pago e estornado", "Execução financeira por porte."),
    "origem-por-porte": (origem_por_porte, "Origem do fornecedor por porte", "Local, Ceará e outras UFs, empilhado por porte."),
    "origem-municipios": (origem_municipios, "Municípios de origem dos fornecedores", "Municípios cearenses que mais recebem (barras; o mapa exige GeoJSON)."),
    "treemap-naturezas": (treemap_naturezas, "Naturezas e principais fornecedores", "Tamanho = valor pago; cor = MPE (verde) ou demais (laranja)."),
    "sankey-orgao-natureza-porte": (sankey_orgao_natureza_porte, "Fluxo: órgão, natureza e porte", "Do dinheiro da secretaria ao porte do fornecedor."),
    "multiplos-por-natureza": (multiplos_por_natureza, "Evolução mensal por natureza", "Sete mini-séries, uma por natureza."),
    "waterfall-variacao-anual": (waterfall_variacao_anual, "Variação anual do valor pago às MPEs", "Contribuição de cada natureza entre os dois últimos anos."),
    "faixas-valor-por-porte": (faixas_valor_por_porte, "Empenhos por faixa de valor", "Quantidade de empenhos por faixa e porte (destaque até R$ 80 mil)."),
    "setores-cnae-por-porte": (setores_cnae_por_porte, "Setores dos fornecedores", "Principais divisões da CNAE por porte (Top 15 + Outros)."),
}


GRUPOS = {
    "Porte e MPE": ["valor-por-porte", "percentual-valor-por-porte", "mpe-vs-demais", "empresas-por-porte",
                    "percentual-empresas-por-porte", "me-vs-epp", "valor-medio-por-empresa", "cartoes-kpi"],
    "Natureza da despesa": ["valor-por-natureza", "percentual-por-natureza", "valor-mpe-por-natureza", "natureza-por-porte",
                            "treemap-naturezas", "heatmap-mes-natureza", "multiplos-por-natureza"],
    "Evolução no tempo": ["valor-mpe-por-ano", "evolucao-share-mpe", "evolucao-participacao-empresas-mpe", "crescimento-mpe",
                          "mensal-mpe-vs-demais", "area-acumulada", "waterfall-variacao-anual"],
    "Órgãos": ["ranking-orgaos", "sankey-orgao-natureza-porte"],
    "Municípios e funções": ["ranking-municipios", "ranking-funcao"],
    "Fornecedores": ["pareto-fornecedores", "setores-cnae-por-porte"],
    "Origem geográfica": ["valor-por-origem", "percentual-por-origem", "origem-por-porte", "origem-municipios"],
    "Execução e prazos": ["prazo-pagamento", "empenhado-pago-estornado", "faixas-valor-por-porte"],
}
PARAMETROS_EXPOSTOS = ("top", "ordem", "modo")   # os que a rota aceita na query
GRUPO_DE = {nome: grupo for grupo, nomes in GRUPOS.items() for nome in nomes}


def analises_usadas(nome: str) -> list[str]:
    """Análises (rotas /analise/{nome}) que o gráfico lê: extraídas do código do próprio gráfico."""
    return sorted(set(re.findall(r'ler\("([a-z-]+)"', inspect.getsource(GRAFICOS[nome][0]))))


def parametros_do_grafico(nome: str) -> list[dict]:
    """Parâmetros opcionais além dos filtros (top, modo, ordem...), com o valor padrão."""
    itens = list(inspect.signature(GRAFICOS[nome][0]).parameters.values())[1:]
    return [{"nome": p.name, "padrao": p.default} for p in itens if p.name in PARAMETROS_EXPOSTOS]


def catalogo() -> list[dict]:
    return [
        {"nome": n, "grupo": GRUPO_DE[n], "titulo": titulo, "descricao": descricao, "rota": f"/graficos/{n}",
         "analises": analises_usadas(n), "parametros": parametros_do_grafico(n)}
        for n, (_, titulo, descricao) in GRAFICOS.items()
    ]


def construir(nome: str, ler, subtitulo: str = "", **opcoes) -> go.Figure:
    """Monta o gráfico `nome` lendo as análises por `ler`; KeyError se não existir, GraficoIndisponivel se faltar dado."""
    construtor, titulo, _ = GRAFICOS[nome]
    return _estilo(construtor(ler, **opcoes), titulo, subtitulo)
