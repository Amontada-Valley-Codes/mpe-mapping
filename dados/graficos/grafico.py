import plotly.graph_objects as go
import pandas as pd

# Mapeia os códigos salvos no banco para os rótulos exibidos no dashboard
PORTE_LABELS = {
    "ME": "Microempresa",
    "EPP": "Empresa de Pequeno Porte",
    "DEMAIS": "Demais",
}

PORTE_COLORS = {
    "Microempresa": "#6C63FF",
    "Empresa de Pequeno Porte": "#2ECC71",
    "Demais": "#FF5A3C",
}


def grafico_valor_por_porte(df: pd.DataFrame) -> go.Figure:
    """
    Gera gráfico de barras: valor total contratado, agrupado por porte da empresa.
    Espera um DataFrame com as colunas 'porte_empresa' e 'valor_vencedor'
    (retornado por get_itens_com_empresa()).
    """
    agrupado = df.groupby("porte_empresa")["valor_vencedor"].sum().reset_index()
    agrupado["porte_label"] = agrupado["porte_empresa"].map(PORTE_LABELS).fillna(agrupado["porte_empresa"])

    fig = go.Figure(
        data=[
            go.Bar(
                x=agrupado["porte_label"],
                y=agrupado["valor_vencedor"],
                marker_color=[PORTE_COLORS.get(p, "#6C63FF") for p in agrupado["porte_label"]],
            )
        ]
    )

    fig.update_layout(
        title="Valor contratado por porte",
        xaxis_title="Porte da empresa",
        yaxis_title="Valor contratado (R$)",
        template="plotly_dark",
    )

    return fig


def grafico_empresas_por_porte(df: pd.DataFrame) -> go.Figure:
    """
    Gera gráfico de pizza: quantidade de empresas vencedoras distintas,
    agrupadas por porte. Espera um DataFrame com as colunas 'cnpj_vencedor'
    e 'porte_empresa' (retornado por get_itens_com_empresa()).
    """
    empresas_unicas = df.drop_duplicates(subset="cnpj_vencedor")
    agrupado = empresas_unicas.groupby("porte_empresa")["cnpj_vencedor"].count().reset_index()
    agrupado.columns = ["porte_empresa", "quantidade"]
    agrupado["porte_label"] = agrupado["porte_empresa"].map(PORTE_LABELS).fillna(agrupado["porte_empresa"])

    fig = go.Figure(
        data=[
            go.Pie(
                labels=agrupado["porte_label"],
                values=agrupado["quantidade"],
                marker=dict(colors=[PORTE_COLORS.get(p, "#6C63FF") for p in agrupado["porte_label"]]),
                hole=0.0,
            )
        ]
    )

    fig.update_layout(
        title="Empresas vencedoras por porte",
        template="plotly_dark",
    )

    return fig