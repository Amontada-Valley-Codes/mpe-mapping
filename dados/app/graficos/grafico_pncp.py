"""
Gráficos (plotly) das licitações do PNCP.

Mesma regra do grafico.py (GRA-00): nenhum gráfico calcula dados, cada um
consome uma análise de app/analise/analise_pncp.py por meio de `ler`,
uma função ler(nome_da_analise) -> DataFrame que a rota fornece.

    construir("valor-por-modalidade", ler, subtitulo)  ->  go.Figure

GRAFICOS_PNCP é o catálogo (rota /pncp/graficos). Ainda não há consumidor no
front: a rota é aditiva, pode evoluir livremente sem risco de quebrar nada.
"""
import inspect
import re

import plotly.express as px
import plotly.graph_objects as go

from app.graficos.grafico import GraficoIndisponivel, _vazio, brl

COR_DESTAQUE = "#264653"
COR_ECONOMIA = "#2a9d8f"


def _estilo(fig: go.Figure, titulo: str, subtitulo: str) -> go.Figure:
    fig.update_layout(
        title={"text": f"{titulo}<br><sup>{subtitulo}</sup>", "x": 0.01},
        template="plotly_white", separators=",.", font={"family": "Inter, Arial, sans-serif"},
        margin={"l": 70, "r": 30, "t": 90, "b": 50}, legend_title_text="",
    )
    return fig


def _dinheiro(fig: go.Figure, eixo: str = "y") -> go.Figure:
    getattr(fig, f"update_{eixo}axes")(tickprefix="R$ ", tickformat=",.0f")
    return fig


# ============================================================
# GRÁFICOS
# ============================================================

def valor_por_modalidade(ler):
    df = ler("modalidade").query("valor_estimado > 0")
    _vazio(df)
    fig = px.bar(df, x="modalidade_nome", y="valor_estimado", text=[brl(v) for v in df["valor_estimado"]],
                 labels={"modalidade_nome": "Modalidade", "valor_estimado": "Valor estimado (R$)"},
                 color_discrete_sequence=[COR_DESTAQUE])
    return _dinheiro(fig)


def valor_por_mes(ler):
    df = ler("mensal")
    _vazio(df)
    fig = px.bar(df, x="mes", y="valor_estimado", text=[brl(v) for v in df["valor_estimado"]],
                 labels={"mes": "Mês de publicação", "valor_estimado": "Valor estimado (R$)"},
                 color_discrete_sequence=[COR_DESTAQUE])
    return _dinheiro(fig)


def economia_por_faixa_valor(ler):
    df = ler("faixa-valor").dropna(subset=["economia_percentual"])
    _vazio(df, "Nenhuma licitação homologada no recorte.")
    fig = px.bar(df, x="faixa_valor", y="economia_percentual",
                 text=[f"{v:.1f}%" for v in df["economia_percentual"]],
                 labels={"faixa_valor": "Faixa de valor estimado", "economia_percentual": "Economia (%)"},
                 color_discrete_sequence=[COR_ECONOMIA])
    return fig.update_yaxes(ticksuffix="%")


def prazo_proposta_por_modalidade(ler):
    df = ler("prazo-modalidade")
    _vazio(df, "Nenhuma licitação com prazo de proposta válido no recorte.")
    fig = go.Figure()
    fig.add_bar(x=df["modalidade_nome"], y=df["mediana_dias"], marker_color=COR_DESTAQUE,
                error_y=dict(type="data", symmetric=False,
                             array=df["p75_dias"] - df["mediana_dias"],
                             arrayminus=df["mediana_dias"] - df["p25_dias"]),
                text=[f"{v:.0f} dias" for v in df["mediana_dias"]])
    fig.update_layout(xaxis_title="Modalidade", yaxis_title="Prazo da proposta (dias, mediana e p25–p75)")
    return fig


def sazonalidade_mensal(ler):
    df = ler("sazonalidade")
    _vazio(df)
    nomes_mes = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"]
    df = df.assign(mes_nome=[nomes_mes[m - 1] for m in df["mes_publicacao"]])
    fig = px.bar(df, x="mes_nome", y="indice_sazonalidade",
                 labels={"mes_nome": "Mês", "indice_sazonalidade": "Índice de sazonalidade (100 = média)"},
                 color_discrete_sequence=[COR_DESTAQUE])
    fig.add_hline(y=100, line_dash="dash", line_color="#6b7280")
    return fig


# ============================================================
# CATÁLOGO
# ============================================================

GRAFICOS_PNCP = {
    "valor-por-modalidade": (valor_por_modalidade, "Valor estimado por modalidade", "Quanto cada modalidade de licitação representa em valor estimado."),
    "valor-por-mes": (valor_por_mes, "Valor estimado por mês", "Evolução mensal do valor estimado das licitações publicadas."),
    "economia-por-faixa-valor": (economia_por_faixa_valor, "Economia por faixa de valor", "Economia (estimado vs. homologado) nas licitações já homologadas, por faixa de valor."),
    "prazo-proposta-por-modalidade": (prazo_proposta_por_modalidade, "Prazo da proposta por modalidade", "Dias entre abertura e encerramento da proposta: mediana e faixa p25–p75."),
    "sazonalidade-mensal": (sazonalidade_mensal, "Sazonalidade mensal", "Concentração das licitações por mês do ano (todos os anos somados)."),
}


def analises_usadas(nome: str) -> list[str]:
    """Análises (rotas /pncp/analise/{nome}) que o gráfico lê: extraídas do código do próprio gráfico."""
    return sorted(set(re.findall(r'ler\("([a-z-]+)"', inspect.getsource(GRAFICOS_PNCP[nome][0]))))


def catalogo() -> list[dict]:
    return [
        {"nome": nome, "titulo": titulo, "descricao": descricao, "rota": f"/pncp/graficos/{nome}",
         "analises": analises_usadas(nome)}
        for nome, (_, titulo, descricao) in GRAFICOS_PNCP.items()
    ]


def construir(nome: str, ler, subtitulo: str = "") -> go.Figure:
    """Monta o gráfico `nome` lendo as análises por `ler`; KeyError se não existir, GraficoIndisponivel se faltar dado."""
    construtor, titulo, _ = GRAFICOS_PNCP[nome]
    fig = construtor(ler)
    return _estilo(fig, titulo, subtitulo)
