import plotly.express as px
import pandas as pd

# coluna
def grafico_valor_por_porte(analise):

    df = pd.DataFrame({
        "porte": [
            "Microempresa",
            "Empresa de Pequeno Porte",
            "Demais"
        ],
        "valor": [
            analise["valor_me"],
            analise["valor_epp"],
            analise["valor_demais"]
        ]
    })

    fig = px.bar(
        df,
        x="porte",
        y="valor",
        title="Valor das compras por porte empresarial",
        labels={
            "porte": "Porte da empresa",
            "valor": "Valor contratado (R$)"
        }
    )

    return fig


# pizza
def grafico_empresas_por_porte(analise):

    df = pd.DataFrame({
        "porte": [
            "Microempresa",
            "Empresa de Pequeno Porte",
            "Demais"
        ],
        "quantidade": [
            analise["micro_empresas"],
            analise["pequenas_empresas"],
            analise["demais_empresas"]
        ]
    })

    fig = px.pie(
        df,
        names="porte",
        values="quantidade",
        title="Empresas vencedoras por porte"
    )

    return fig