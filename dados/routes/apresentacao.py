import json

from fastapi import APIRouter
from fastapi.responses import JSONResponse

from database.get_db import get_itens_com_empresa
from graficos.grafico import grafico_valor_por_porte, grafico_empresas_por_porte

dashboard_router = APIRouter()


@dashboard_router.get("/dashboard")
def dashboard():
    """
    Retorna os indicadores numéricos dos cards de topo:
    total de empresas, ME+EPP, valor das MPEs e participação.
    """
    df = get_itens_com_empresa()

    if df.empty:
        return {
            "total_empresas": 0,
            "me_epp": {"quantidade": 0, "percentual": 0},
            "valor_mpes": {"valor": 0, "percentual": 0},
        }

    total_empresas = df["cnpj_vencedor"].nunique()

    df_mpe = df[df["classificacao_mpe"] == "MPE"]
    qtd_me_epp = df_mpe["cnpj_vencedor"].nunique()
    percentual_me_epp = round((qtd_me_epp / total_empresas) * 100, 1) if total_empresas else 0

    valor_total_contratado = df["valor_vencedor"].sum()
    valor_mpes = df_mpe["valor_vencedor"].sum()
    participacao_mpes = (
        round((valor_mpes / valor_total_contratado) * 100, 1) if valor_total_contratado else 0
    )

    return {
        "total_empresas": int(total_empresas),
        "me_epp": {
            "quantidade": int(qtd_me_epp),
            "percentual": percentual_me_epp,
        },
        "valor_mpes": {
            "valor": round(valor_mpes, 2),
            "percentual": participacao_mpes,
        },
    }


@dashboard_router.get("/graficos_coluna")
def graficos_coluna():
    """Retorna o gráfico de barras 'Valor contratado por porte' em formato Plotly JSON."""
    df = get_itens_com_empresa()
    fig = grafico_valor_por_porte(df)
    return JSONResponse(content=json.loads(fig.to_json()))


@dashboard_router.get("/graficos_pizza")
def graficos_pizza():
    """Retorna o gráfico de pizza 'Empresas vencedoras por porte' em formato Plotly JSON."""
    df = get_itens_com_empresa()
    fig = grafico_empresas_por_porte(df)
    return JSONResponse(content=json.loads(fig.to_json()))