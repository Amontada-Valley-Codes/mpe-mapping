import json
from functools import lru_cache

import pandas as pd
from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import JSONResponse

from database.get_db import get_dotacoes, get_empresas, get_itens_licitacao

from analise.analise import (
    preparar_dados,
    aplicar_filtros,
    normalizar_chave,
    filtrar_por_periodo,
    analisar_por_porte,
    analisar_origem,
    analisar_origem_por_porte,
    analisar_por_municipio,
    analisar_mensal,
    analisar_anual,
    analisar_mpe_anual,
    analisar_naturezas,
    gerar_diagnostico,
)

from graficos.grafico import (
    grafico_valor_por_porte,
    grafico_percentual_valor_por_porte,
    grafico_valor_mpe_vs_demais,
    grafico_empresas_por_porte,
    grafico_percentual_empresas_por_porte,
    grafico_me_vs_epp,
    grafico_valor_medio_por_empresa,
    grafico_valor_mpe_por_ano,
    grafico_evolucao_shares_mpe,
    grafico_evolucao_participacao_empresas_mpe,
    grafico_crescimento_mpe,
    grafico_valor_por_origem_geografica,
    grafico_percentual_por_origem_geografica,
    grafico_valor_por_natureza,
    grafico_percentual_por_natureza,
    grafico_valor_mpe_por_natureza,
)

dashboard_router = APIRouter()


# ============================================================
# 1. CARGA DE DADOS (lazy + cache)
# ============================================================

@lru_cache(maxsize=1)
def _tabelas_brutas():
    """Lê as tabelas do banco uma única vez e padroniza as chaves de junção."""
    itens = get_itens_licitacao().copy()
    empresas = get_empresas().copy()
    dotacoes = get_dotacoes().copy()

    itens["codigo_municipio"] = normalizar_chave(itens["codigo_municipio"])
    itens["cnpj_vencedor"] = normalizar_chave(itens["cnpj_vencedor"])
    itens["data_licitacao"] = pd.to_datetime(
        itens["data_licitacao"], errors="coerce"
    )

    empresas["cnpj"] = normalizar_chave(empresas["cnpj"])

    dotacoes["codigo_municipio"] = normalizar_chave(dotacoes["codigo_municipio"])
    dotacoes["exercicio_orcamento"] = pd.to_numeric(
        dotacoes["exercicio_orcamento"], errors="coerce"
    )

    return itens, empresas, dotacoes


@lru_cache(maxsize=1)
def _dados_preparados():
    """Resultado de preparar_dados() (itens + empresas, dotações com natureza)."""
    itens, empresas, dotacoes = _tabelas_brutas()
    return preparar_dados(itens, dotacoes, empresas)


@lru_cache(maxsize=1)
def _municipios_df():
    """
    DataFrame com codigo_municipio e nome_municipio, usado nos gráficos
    de origem geográfica. Ajuste as chaves se o municipios.json for diferente.
    """
    with open("municipios.json", "r", encoding="utf-8") as arquivo:
        df = pd.DataFrame(json.load(arquivo))

    df["codigo_municipio"] = normalizar_chave(df["codigo_municipio"])
    return df


# ============================================================
# 2. FILTROS COMUNS
# ============================================================

class Filtros:
    """Query params compartilhados por todas as rotas."""

    def __init__(
        self,
        municipio_codigo: str | None = Query(None),
        ano_inicio: int | None = Query(None),
        ano_fim: int | None = Query(None),
    ):
        self.municipio_codigo = municipio_codigo
        self.ano_inicio = ano_inicio
        self.ano_fim = ano_fim

    @property
    def data_inicio(self):
        return f"{self.ano_inicio}-01-01" if self.ano_inicio else None

    @property
    def data_fim(self):
        return f"{self.ano_fim}-12-31" if self.ano_fim else None


def _itens_filtrados(f: Filtros):
    """Itens brutos filtrados (entrada dos gráficos)."""
    itens, _, _ = _tabelas_brutas()

    if f.municipio_codigo:
        itens = itens[itens["codigo_municipio"] == f.municipio_codigo.strip()]

    return filtrar_por_periodo(
        itens, "data_licitacao", f.data_inicio, f.data_fim
    )


def _dotacoes_filtradas(f: Filtros):
    _, _, dotacoes = _tabelas_brutas()

    if f.municipio_codigo:
        dotacoes = dotacoes[
            dotacoes["codigo_municipio"] == f.municipio_codigo.strip()
        ]
    if f.ano_inicio:
        dotacoes = dotacoes[dotacoes["exercicio_orcamento"] >= f.ano_inicio]
    if f.ano_fim:
        dotacoes = dotacoes[dotacoes["exercicio_orcamento"] <= f.ano_fim]

    return dotacoes


def _dados_analise_filtrados(f: Filtros):
    """Itens já unidos com empresas e filtrados (entrada das análises)."""
    dados, _ = _dados_preparados()
    return aplicar_filtros(
        dados,
        municipio=f.municipio_codigo,
        data_inicio=f.data_inicio,
        data_fim=f.data_fim,
    )


def _df_para_json(df: pd.DataFrame):
    """Converte DataFrame em lista de dicts (NaN/NA viram null)."""
    return json.loads(df.to_json(orient="records", force_ascii=False))


# ============================================================
# 3. MUNICÍPIOS
# ============================================================

@dashboard_router.get("/municipios")
def listar_municipios():
    with open("municipios.json", "r", encoding="utf-8") as arquivo:
        return json.load(arquivo)


# ============================================================
# 4. ROTAS DE ANÁLISE (JSON)
# ============================================================

ANALISES = {
    "porte": analisar_por_porte,
    "origem": analisar_origem,
    "origem-por-porte": analisar_origem_por_porte,
    "municipio": analisar_por_municipio,
    "mensal": analisar_mensal,
    "anual": analisar_anual,
    "mpe-anual": analisar_mpe_anual,
}


def _calcular_analise(nome: str, f: Filtros):
    dados_f = _dados_analise_filtrados(f)

    if nome == "natureza":
        _, dotacoes_prep = _dados_preparados()
        return analisar_naturezas(dados_f, dotacoes_prep)

    if nome == "diagnostico":
        dados, dotacoes_prep = _dados_preparados()
        return gerar_diagnostico(dados, dados_f, dotacoes_prep)

    return ANALISES[nome](dados_f)


def _criar_rota_analise(nome: str):
    def rota(f: Filtros = Depends()):
        return _df_para_json(_calcular_analise(nome, f))

    rota.__name__ = f"analise_{nome.replace('-', '_')}"
    dashboard_router.add_api_route(
        f"/analise/{nome}",
        rota,
        methods=["GET"],
        name=rota.__name__,
        tags=["Análises"],
    )


for _nome in [*ANALISES.keys(), "natureza", "diagnostico"]:
    _criar_rota_analise(_nome)


@dashboard_router.get("/analise", tags=["Análises"])
def analise_completa(f: Filtros = Depends()):
    """Todas as análises de uma vez, em um único JSON."""
    nomes = [*ANALISES.keys(), "natureza", "diagnostico"]
    return {
        nome.replace("-", "_"): _df_para_json(_calcular_analise(nome, f))
        for nome in nomes
    }


# ============================================================
# 5. ROTAS DE GRÁFICOS (JSON do Plotly)
# ============================================================
# tipo: quais tabelas a função de gráfico recebe
#   "itens_empresas"            -> func(itens, empresas)
#   "itens_empresas_municipios" -> func(itens, empresas, municipios)
#   "dotacoes"                  -> func(dotacoes)

GRAFICOS = {
    "valor-por-porte": (grafico_valor_por_porte, "itens_empresas"),
    "percentual-valor-por-porte": (grafico_percentual_valor_por_porte, "itens_empresas"),
    "mpe-vs-demais": (grafico_valor_mpe_vs_demais, "itens_empresas"),
    "empresas-por-porte": (grafico_empresas_por_porte, "itens_empresas"),
    "percentual-empresas-por-porte": (grafico_percentual_empresas_por_porte, "itens_empresas"),
    "me-vs-epp": (grafico_me_vs_epp, "itens_empresas"),
    "valor-medio-por-empresa": (grafico_valor_medio_por_empresa, "itens_empresas"),
    "valor-mpe-por-ano": (grafico_valor_mpe_por_ano, "itens_empresas"),
    "evolucao-share-mpe": (grafico_evolucao_shares_mpe, "itens_empresas"),
    "evolucao-participacao-empresas-mpe": (grafico_evolucao_participacao_empresas_mpe, "itens_empresas"),
    "crescimento-mpe": (grafico_crescimento_mpe, "itens_empresas"),
    "valor-por-origem": (grafico_valor_por_origem_geografica, "itens_empresas_municipios"),
    "percentual-por-origem": (grafico_percentual_por_origem_geografica, "itens_empresas_municipios"),
    "valor-por-natureza": (grafico_valor_por_natureza, "dotacoes"),
    "percentual-por-natureza": (grafico_percentual_por_natureza, "dotacoes"),
    "valor-mpe-por-natureza": (grafico_valor_mpe_por_natureza, "itens_empresas"),
}


def _gerar_figura(nome: str, f: Filtros):
    func, tipo = GRAFICOS[nome]
    _, empresas, _ = _tabelas_brutas()

    if tipo == "dotacoes":
        dotacoes = _dotacoes_filtradas(f)
        if dotacoes.empty:
            raise HTTPException(404, "Sem dotações para o filtro informado.")
        return func(dotacoes)

    itens = _itens_filtrados(f)
    if itens.empty:
        raise HTTPException(404, "Sem itens para o filtro informado.")

    if tipo == "itens_empresas_municipios":
        return func(itens, empresas, _municipios_df())

    return func(itens, empresas)


def _criar_rota_grafico(nome: str):
    def rota(f: Filtros = Depends()):
        fig = _gerar_figura(nome, f)

        if fig is None:
            raise HTTPException(
                501,
                "Este gráfico ainda não é possível: os itens não possuem "
                "natureza de despesa diretamente relacionada.",
            )

        return JSONResponse(content=json.loads(fig.to_json()))

    rota.__name__ = f"grafico_{nome.replace('-', '_')}"
    dashboard_router.add_api_route(
        f"/graficos/{nome}",
        rota,
        methods=["GET"],
        name=rota.__name__,
        tags=["Gráficos"],
    )
    return rota


_rotas_graficos = {nome: _criar_rota_grafico(nome) for nome in GRAFICOS}


@dashboard_router.get("/graficos", tags=["Gráficos"])
def listar_graficos():
    """Catálogo dos gráficos disponíveis."""
    return [
        {"nome": nome, "rota": f"/graficos/{nome}"} for nome in GRAFICOS
    ]


# ============================================================
# 6. ROTAS ANTIGAS (compatibilidade com o front atual)
# ============================================================

ROTAS_LEGADAS = {
    "/graficos_coluna": "valor-por-porte",
    "/graficos_pizza": "empresas-por-porte",
    "/graficos_valor_por_natureza": "valor-por-natureza",
}

for _caminho, _nome in ROTAS_LEGADAS.items():
    dashboard_router.add_api_route(
        _caminho,
        _rotas_graficos[_nome],
        methods=["GET"],
        include_in_schema=False,
    )


# ============================================================
# 7. UTILITÁRIO: limpar cache após atualizar o banco
# ============================================================

# @dashboard_router.post("/recarregar", tags=["Admin"])
# def recarregar_dados():
#     _tabelas_brutas.cache_clear()
#     _dados_preparados.cache_clear()
#     _municipios_df.cache_clear()
#     return {"status": "cache limpo"}