import pandas as pd
import plotly.express as px
<<<<<<< HEAD
=======

from dados.analise.analise import analisar_me_epp

from dados.kpis.kpis import (
    share_financeiro_e_empresas_mpe,
    share_itens_mpe,
    share_por_ano,
    crescimento_mpe,
    teste_t_welch_mpe,
    valor_mpe_por_ano,
)
>>>>>>> 62653d9 (Update grafico.py)


<<<<<<< HEAD
=======

# ============================================================
# FUNÇÃO AUXILIAR
# ============================================================

def _analise(
    df,
    municipio_codigo=None,
    ano_inicio=None,
    ano_fim=None
):
    """
    Centraliza a chamada da análise oficial.

    O gráfico NÃO faz a análise dos dados.
    Ele recebe os resultados produzidos por analisar_me_epp().
    """

    return analisar_me_epp(
        df,
        municipio_codigo,
        ano_inicio,
        ano_fim
    )


# ============================================================
# 1. VALOR DAS COMPRAS POR PORTE
# ============================================================

def grafico_valor_por_porte(
    df,
    municipio_codigo=None,
    ano_inicio=None,
    ano_fim=None
):
    """
    Mostra o valor total das compras públicas
    dividido entre ME, EPP e Demais.

    Fonte dos indicadores:
        analisar_me_epp()
    """

    analise = _analise(
        df,
        municipio_codigo,
        ano_inicio,
        ano_fim
    )

<<<<<<< HEAD
    fig.update_traces(
        textposition="inside",
        textinfo="percent+label"
    )

    return fig


# ============================================================
# 3.  - SERVIÇOS DE CONSULTORIA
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
# 4.  - OUTROS SERVIÇOS DE TERCEIROS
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
# 5.- SERVIÇOS DE TIC       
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
# 6.  - OBRAS E INSTALAÇÕES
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
# 7.- EQUIPAMENTOS E MATERIAL PERMANENTE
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
# GRÁFICO- COMPARAÇÃO POR PORTE     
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
=======
    dados = pd.DataFrame({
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
>>>>>>> 62653d9 (Update grafico.py)

    fig = px.bar(
        dados,
        x="porte",
        y="valor",
<<<<<<< HEAD
<<<<<<< HEAD
        title="Valor das compras por porte empresarial",
        labels={"porte": "Porte da empresa", "valor": "Valor contratado (R$)"},
=======
        title="Valor das Compras por Porte Empresarial",
=======
        title="Valor das compras públicas por porte empresarial",
>>>>>>> 62653d9 (Update grafico.py)
        labels={
            "porte": "Porte da empresa",
            "valor": "Valor contratado (R$)"
        },
<<<<<<< HEAD
        text_auto=".2f"
>>>>>>> 8dffaba (Update grafico.py)
=======
        text_auto=".2s"
>>>>>>> 62653d9 (Update grafico.py)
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
# 2. PERCENTUAL FINANCEIRO POR PORTE
# ============================================================

def grafico_percentual_valor_por_porte(
    df,
    municipio_codigo=None,
    ano_inicio=None,
    ano_fim=None
):
    """
    Mostra a participação financeira de ME, EPP e Demais.

    Os percentuais vêm diretamente da análise oficial.
    """

    analise = _analise(
        df,
        municipio_codigo,
        ano_inicio,
        ano_fim
    )

    dados = pd.DataFrame({
        "porte": [
            "Microempresa",
            "Empresa de Pequeno Porte",
            "Demais"
        ],
        "percentual": [
            analise["percentual_valor_me"],
            analise["percentual_valor_epp"],
            analise["percentual_valor_demais"]
        ]
    })

    fig = px.bar(
        dados,
        x="porte",
        y="percentual",
        title="Participação financeira por porte empresarial",
        labels={
            "porte": "Porte da empresa",
            "percentual": "Participação (%)"
        },
        text="percentual"
    )

    fig.update_traces(
        texttemplate="%{text:.2f}%",
        textposition="outside"
    )

    return fig


# ============================================================
# 3. MPE X DEMAIS — VALOR
# ============================================================

def grafico_valor_mpe_vs_demais(
    df,
    municipio_codigo=None,
    ano_inicio=None,
    ano_fim=None
):
    """
    Compara o valor destinado às MPEs com o valor
    destinado às demais empresas.

    MPE = ME + EPP.
    """

    analise = _analise(
        df,
        municipio_codigo,
        ano_inicio,
        ano_fim
    )

    dados = pd.DataFrame({
        "grupo": [
            "MPE (ME + EPP)",
            "Demais empresas"
        ],
        "valor": [
            analise["valor_me_epp"],
            analise["valor_demais"]
        ]
    })

    fig = px.pie(
        dados,
        names="grupo",
        values="valor",
        title="Distribuição do valor das compras: MPE x Demais",
        hole=0.45
    )

    fig.update_traces(
        texttemplate="%{percent:.2f}%"
    )

    return fig


# ============================================================
# 4. QUANTIDADE DE EMPRESAS POR PORTE
# ============================================================

def grafico_empresas_por_porte(
    df,
    municipio_codigo=None,
    ano_inicio=None,
    ano_fim=None
):
    """
    Mostra a quantidade de empresas vencedoras
    por porte empresarial.

    Os números vêm da análise oficial.
    """

    analise = _analise(
        df,
        municipio_codigo,
        ano_inicio,
        ano_fim
    )

    dados = pd.DataFrame({
        "porte": [
            "Microempresa",
            "Empresa de Pequeno Porte",
            "Demais"
        ],
        "empresas": [
            analise["micro_empresas"],
            analise["pequenas_empresas"],
            analise["demais_empresas"]
        ]
    })

<<<<<<< HEAD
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
=======
    fig = px.bar(
        dados,
        x="porte",
        y="empresas",
        title="Quantidade de empresas vencedoras por porte",
        labels={
            "porte": "Porte da empresa",
            "empresas": "Quantidade de empresas"
        },
        text="empresas"
>>>>>>> 62653d9 (Update grafico.py)
    )

    return fig


# ============================================================
# 5. PERCENTUAL DE EMPRESAS POR PORTE
# ============================================================

def grafico_percentual_empresas_por_porte(
    df,
    municipio_codigo=None,
    ano_inicio=None,
    ano_fim=None
):
    """
    Mostra a participação percentual das empresas
    vencedoras por porte.

    Não recalcula o percentual de Demais aqui.
    O valor precisa vir da camada de análise.
    """

    analise = _analise(
        df,
        municipio_codigo,
        ano_inicio,
        ano_fim
    )

    dados = pd.DataFrame({
        "porte": [
            "Microempresa",
            "Empresa de Pequeno Porte",
            "Demais"
        ],
        "percentual": [
            analise["percentual_me"],
            analise["percentual_epp"],
            analise["percentual_demais"]
        ]
    })

    fig = px.pie(
        dados,
        names="porte",
        values="percentual",
        title="Participação das empresas vencedoras por porte"
    )

    fig.update_traces(
        texttemplate="%{percent:.2f}%"
    )

    return fig


# ============================================================
# 6. ME X EPP — COMPARAÇÃO FINANCEIRA
# ============================================================

def grafico_me_vs_epp(
    df,
    municipio_codigo=None,
    ano_inicio=None,
    ano_fim=None
):
    """
    Compara financeiramente Microempresas e EPPs.
    """

    analise = _analise(
        df,
        municipio_codigo,
        ano_inicio,
        ano_fim
    )

    dados = pd.DataFrame({
        "porte": [
            "Microempresa",
            "Empresa de Pequeno Porte"
        ],
        "valor": [
            analise["valor_me"],
            analise["valor_epp"]
        ]
    })

    fig = px.bar(
        dados,
        x="porte",
        y="valor",
        title="Valor das compras públicas: ME x EPP",
        labels={
            "porte": "Porte",
            "valor": "Valor contratado (R$)"
        },
        text_auto=".2s"
    )

    return fig


# ============================================================
# 7. VALOR MÉDIO POR EMPRESA
# ============================================================

def grafico_valor_medio_por_empresa(
    df,
    municipio_codigo=None,
    ano_inicio=None,
    ano_fim=None
):
    """
    Mostra o valor médio por empresa.

    IMPORTANTE:
    A métrica deve ser fornecida pela camada de análise.
    Caso o campo ainda não exista em analisar_me_epp(),
    o gráfico informa que o indicador não está disponível.
    """

    analise = _analise(
        df,
        municipio_codigo,
        ano_inicio,
        ano_fim
    )

    campos_necessarios = [
        "valor_medio_me",
        "valor_medio_epp",
        "valor_medio_demais"
    ]

    if not all(campo in analise for campo in campos_necessarios):
        return px.bar(
            title=(
                "Valor médio por empresa — "
                "indicador ainda não disponível na análise"
            )
        )

    dados = pd.DataFrame({
        "porte": [
            "Microempresa",
            "Empresa de Pequeno Porte",
            "Demais"
        ],
        "valor_medio": [
            analise["valor_medio_me"],
            analise["valor_medio_epp"],
            analise["valor_medio_demais"]
        ]
    })

    fig = px.bar(
        dados,
        x="porte",
        y="valor_medio",
        title="Valor médio vencido por empresa, por porte",
        labels={
            "porte": "Porte da empresa",
            "valor_medio": "Valor médio (R$)"
        },
        text_auto=".2s"
    )

    return fig


# ============================================================
# 8. EVOLUÇÃO DO VALOR DESTINADO ÀS MPEs
# ============================================================

def grafico_valor_mpe_por_ano(
    df,
    municipio_codigo=None
):
    """
    Usa exclusivamente o KPI oficial valor_mpe_por_ano().
    """

    dados_ano = valor_mpe_por_ano(
        df,
        municipio_codigo
    )

    if not dados_ano:
        return px.line(
            title="Evolução do valor vencido por MPEs — sem dados"
        )

    dados = pd.DataFrame({
        "ano": list(dados_ano.keys()),
        "valor_mpe": list(dados_ano.values())
    })

    dados = dados.sort_values("ano")

    fig = px.line(
        dados,
        x="ano",
        y="valor_mpe",
        markers=True,
        title="Evolução do valor vencido por MPEs",
        labels={
            "ano": "Ano",
            "valor_mpe": "Valor vencido por MPEs (R$)"
        }
    )

    return fig


# ============================================================
# 9. EVOLUÇÃO DOS SHARES DE MPE
# ============================================================

def grafico_evolucao_shares_mpe(
    df,
    municipio_codigo=None
):
    """
    Usa o KPI oficial share_por_ano().

    Indicadores:
        - Share financeiro MPE
        - Share de empresas MPE
        - Share de itens MPE
    """

    dados_ano = share_por_ano(
        df,
        municipio_codigo
    )

    if not dados_ano:
        return px.line(
            title="Evolução dos indicadores de MPEs — sem dados"
        )

    linhas = []

    for ano, dados in dados_ano.items():

        linhas.append({
            "ano": ano,
            "Share financeiro MPE": dados[
                "share_financeiro_mpe"
            ],
            "Share de empresas MPE": dados[
                "share_empresas_mpe"
            ],
            "Share de itens MPE": dados[
                "share_itens_mpe"
            ]
        })

    dados = pd.DataFrame(linhas).sort_values("ano")

    dados_long = dados.melt(
        id_vars="ano",
        var_name="indicador",
        value_name="percentual"
    )

    fig = px.line(
        dados_long,
        x="ano",
        y="percentual",
        color="indicador",
        markers=True,
        title="Evolução dos indicadores de participação das MPEs",
        labels={
            "ano": "Ano",
            "percentual": "Participação (%)",
            "indicador": "Indicador"
        }
    )

    return fig


# ============================================================
# 10. CRESCIMENTO ANUAL DOS SHARES
# ============================================================

def grafico_crescimento_mpe(
    df,
    municipio_codigo=None
):
    """
    Usa exclusivamente o KPI crescimento_mpe().
    """

    dados_crescimento = crescimento_mpe(
        df,
        municipio_codigo
    )

    if not dados_crescimento:
        return px.bar(
            title=(
                "Crescimento anual dos indicadores "
                "de MPEs — dados insuficientes"
            )
        )

    linhas = []

    for ano, dados in dados_crescimento.items():

        linhas.append({
            "ano": ano,
            "Share financeiro": dados[
                "crescimento_share_financeiro"
            ],
            "Share de empresas": dados[
                "crescimento_share_empresas"
            ],
            "Share de itens": dados[
                "crescimento_share_itens"
            ]
        })

    dados = pd.DataFrame(linhas).sort_values("ano")

    dados_long = dados.melt(
        id_vars="ano",
        var_name="indicador",
        value_name="crescimento"
    )

    fig = px.bar(
        dados_long,
        x="ano",
        y="crescimento",
        color="indicador",
        barmode="group",
        title="Variação anual dos indicadores de MPEs",
        labels={
            "ano": "Ano",
            "crescimento": "Variação (%)",
            "indicador": "Indicador"
        }
    )

    return fig


# ============================================================
# 11. TESTE T DE WELCH
# ============================================================

def grafico_teste_t_welch_mpe(
    df,
    municipio_codigo=None
):
    """
    Apresenta o resultado do teste estatístico de Welch.

    O cálculo estatístico pertence ao kpis.py.
    Aqui apenas transformamos o resultado em uma figura.
    """

    resultado = teste_t_welch_mpe(
        df,
        municipio_codigo
    )

    if not resultado:
        return px.bar(
            title="Teste t de Welch — sem dados disponíveis"
        )

    dados = pd.DataFrame({
        "indicador": [
            "Estatística t",
            "p-valor"
        ],
        "valor": [
            resultado.get("estatistica_t"),
            resultado.get("p_valor")
        ]
    })

    dados = dados.dropna()

    if dados.empty:
        return px.bar(
            title="Teste t de Welch — resultado não disponível"
        )

    fig = px.bar(
        dados,
        x="indicador",
        y="valor",
        title="Resultado do teste t de Welch — MPEs",
        labels={
            "indicador": "Indicador",
            "valor": "Valor"
        },
        text="valor"
    )

    return fig


# ============================================================
# 12. GERAR TODOS OS GRÁFICOS
# ============================================================

def gerar_graficos(
    df,
    municipio_codigo=None,
    ano_inicio=None,
    ano_fim=None
):
    """
    Gera todas as figuras do projeto.

    A função não calcula KPIs.
    Ela somente chama:
        - análise oficial
        - KPIs oficiais
        - funções de visualização
    """

    return {

        "valor_por_porte":
            grafico_valor_por_porte(
                df,
                municipio_codigo,
                ano_inicio,
                ano_fim
            ),

        "percentual_valor_por_porte":
            grafico_percentual_valor_por_porte(
                df,
                municipio_codigo,
                ano_inicio,
                ano_fim
            ),

        "valor_mpe_vs_demais":
            grafico_valor_mpe_vs_demais(
                df,
                municipio_codigo,
                ano_inicio,
                ano_fim
            ),

        "empresas_por_porte":
            grafico_empresas_por_porte(
                df,
                municipio_codigo,
                ano_inicio,
                ano_fim
            ),

        "percentual_empresas_por_porte":
            grafico_percentual_empresas_por_porte(
                df,
                municipio_codigo,
                ano_inicio,
                ano_fim
            ),

        "me_vs_epp":
            grafico_me_vs_epp(
                df,
                municipio_codigo,
                ano_inicio,
                ano_fim
            ),

        "valor_medio_por_empresa":
            grafico_valor_medio_por_empresa(
                df,
                municipio_codigo,
                ano_inicio,
                ano_fim
            ),

        "valor_mpe_por_ano":
            grafico_valor_mpe_por_ano(
                df,
                municipio_codigo
            ),

        "evolucao_shares_mpe":
            grafico_evolucao_shares_mpe(
                df,
                municipio_codigo
            ),

        "crescimento_mpe":
            grafico_crescimento_mpe(
                df,
                municipio_codigo
            ),

        "teste_t_welch_mpe":
            grafico_teste_t_welch_mpe(
                df,
                municipio_codigo
            ),
    }


# ============================================================
# CONTRATO PARA A API
# ============================================================

def figura_para_json(fig):
    """
    Converte uma figura Plotly para o formato
    que pode ser enviado pela API.

    Retorno:

    {
        "data": [...],
        "layout": {...}
    }
    """

    return fig.to_dict()
