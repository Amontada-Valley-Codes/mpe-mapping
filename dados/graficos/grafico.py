import pandas as pd
import plotly.express as px


<<<<<<< HEAD
=======

# ============================================================
# 1. CÓDIGO 30 - MATERIAL DE CONSUMO
# GRÁFICO: BARRAS
# ============================================================

def grafico_material_consumo(analise):

    df = pd.DataFrame({
        "municipio": analise["municipios"],
        "valor": analise["valores"]
    })

    fig = px.bar(
        df,
        x="municipio",
        y="valor",
        title="Gastos com Material de Consumo por Município",
        labels={
            "municipio": "Município",
            "valor": "Valor gasto (R$)"
        },
        text_auto=".2f"
    )

    fig.update_layout(
        xaxis_title="Município",
        yaxis_title="Valor gasto (R$)"
    )

    return fig


# ============================================================
# 2. CÓDIGO 32 - MATERIAL, BEM OU SERVIÇO
# PARA DISTRIBUIÇÃO GRATUITA
# GRÁFICO: PIZZA
# ============================================================

def grafico_distribuicao_gratuita(analise):

    df = pd.DataFrame({
        "tipo": [
            "Material de Consumo",
            "Distribuição Gratuita",
            "Outras Despesas"
        ],
        "valor": [
            analise["valor_material"],
            analise["valor_distribuicao"],
            analise["valor_outras"]
        ]
    })

    fig = px.pie(
        df,
        names="tipo",
        values="valor",
        title="Participação das Despesas no Total",
        hole=0.3
    )

    fig.update_traces(
        textposition="inside",
        textinfo="percent+label"
    )

    return fig


# ============================================================
# 3. CÓDIGO 35 - SERVIÇOS DE CONSULTORIA
# GRÁFICO: DISPERSÃO
# ============================================================

def grafico_servicos_consultoria(analise):

    df = pd.DataFrame({
        "contratos": analise["quantidade_contratos"],
        "valor": analise["valores_contratos"]
    })

    fig = px.scatter(
        df,
        x="contratos",
        y="valor",
        title="Relação entre Contratos e Valor Gasto com Consultoria",
        labels={
            "contratos": "Quantidade de contratos",
            "valor": "Valor gasto (R$)"
        },
        trendline="ols"
    )

    return fig


# ============================================================
# 4. CÓDIGO 39 - OUTROS SERVIÇOS DE TERCEIROS
# PESSOA JURÍDICA
# GRÁFICO: LINHAS
# ============================================================

def grafico_outros_servicos(analise):

    df = pd.DataFrame({
        "periodo": analise["periodos"],
        "valor": analise["valores"]
    })

    fig = px.line(
        df,
        x="periodo",
        y="valor",
        title="Evolução dos Gastos com Serviços de Terceiros",
        labels={
            "periodo": "Período",
            "valor": "Valor gasto (R$)"
        },
        markers=True
    )

    fig.update_layout(
        xaxis_title="Período",
        yaxis_title="Valor gasto (R$)"
    )

    return fig


# ============================================================
# 5. CÓDIGO 40 - SERVIÇOS DE TIC
# PESSOA JURÍDICA
# GRÁFICO: BARRAS EMPILHADAS
# ============================================================

def grafico_servicos_tic(analise):

    df = pd.DataFrame({
        "municipio": analise["municipios"],
        "periodo": analise["periodos"],
        "valor": analise["valores"]
    })

    fig = px.bar(
        df,
        x="municipio",
        y="valor",
        color="periodo",
        title="Gastos com Serviços de TIC por Município e Período",
        labels={
            "municipio": "Município",
            "periodo": "Período",
            "valor": "Valor gasto (R$)"
        },
        barmode="stack",
        text_auto=".2f"
    )

    return fig


# ============================================================
# 6. CÓDIGO 51 - OBRAS E INSTALAÇÕES
# GRÁFICO: ÁREA
# ============================================================

def grafico_obras_instalacoes(analise):

    df = pd.DataFrame({
        "periodo": analise["periodos"],
        "valor": analise["valores"]
    })

    fig = px.area(
        df,
        x="periodo",
        y="valor",
        title="Evolução dos Investimentos em Obras e Instalações",
        labels={
            "periodo": "Período",
            "valor": "Valor investido (R$)"
        }
    )

    fig.update_layout(
        xaxis_title="Período",
        yaxis_title="Valor investido (R$)"
    )

    return fig


# ============================================================
# 7. CÓDIGO 52 - EQUIPAMENTOS E MATERIAL PERMANENTE
# GRÁFICO: HISTOGRAMA
# ============================================================

def grafico_equipamentos(analise):

    df = pd.DataFrame({
        "valor": analise["valores_equipamentos"]
    })

    fig = px.histogram(
        df,
        x="valor",
        nbins=10,
        title="Distribuição dos Valores Gastos em Equipamentos",
        labels={
            "valor": "Valor gasto (R$)",
            "count": "Quantidade de despesas"
        }
    )

    fig.update_layout(
        xaxis_title="Valor gasto (R$)",
        yaxis_title="Quantidade"
    )

    return fig


# ============================================================
# GRÁFICO EXTRA - COMPARAÇÃO POR PORTE
# ============================================================

>>>>>>> 8dffaba (Update grafico.py)
def grafico_valor_por_porte(analise):

    df = pd.DataFrame(
        {
            "porte": ["Microempresa", "Empresa de Pequeno Porte", "Demais"],
            "valor": [
                analise["valor_me"],
                analise["valor_epp"],
                analise["valor_demais"],
            ],
        }
    )

    fig = px.bar(
        df,
        x="porte",
        y="valor",
<<<<<<< HEAD
        title="Valor das compras por porte empresarial",
        labels={"porte": "Porte da empresa", "valor": "Valor contratado (R$)"},
=======
        title="Valor das Compras por Porte Empresarial",
        labels={
            "porte": "Porte da empresa",
            "valor": "Valor contratado (R$)"
        },
        text_auto=".2f"
>>>>>>> 8dffaba (Update grafico.py)
    )

    return fig


<<<<<<< HEAD
def grafico_empresas_por_porte(analise):

    df = pd.DataFrame(
        {
            "porte": ["Microempresa", "Empresa de Pequeno Porte", "Demais"],
            "quantidade": [
                analise["micro_empresas"],
                analise["pequenas_empresas"],
                analise["demais_empresas"],
            ],
        }
    )

    fig = px.pie(
        df, names="porte", values="quantidade", title="Empresas vencedoras por porte"
=======
# ============================================================
# GRÁFICO EXTRA - EMPRESAS POR PORTE
# ============================================================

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
        title="Empresas Vencedoras por Porte",
        hole=0.3
    )

    fig.update_traces(
        textposition="inside",
        textinfo="percent+label"
>>>>>>> 8dffaba (Update grafico.py)
    )

    return fig
