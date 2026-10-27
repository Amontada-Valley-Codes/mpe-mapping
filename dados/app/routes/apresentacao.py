import json
from datetime import datetime
from functools import lru_cache

import pandas as pd
from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import JSONResponse

from app.database.get_db import get_dotacoes, get_empresas, get_itens_licitacao
from app.utils.cache import CacheTTL, TTL_PADRAO_SEGUNDOS, ler_inteiro_env
from app.analise.analise import (
    preparar_dados,
    aplicar_filtros,
    normalizar_chave,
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
from app.graficos.grafico import (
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


def converter_periodo(valor: str | None, inicio: bool) -> str | None:
    if valor is None:
        return None

    if len(valor) == 4 and valor.isdigit():
        if not 1 <= int(valor) <= 9999:
            raise HTTPException(
                status_code=422,
                detail="Informe o período no formato AAAA ou AAAAMMDD.",
            )
        return f"{valor}-01-01" if inicio else f"{valor}-12-31"

    if len(valor) == 8 and valor.isdigit():
        try:
            return datetime.strptime(valor, "%Y%m%d").date().isoformat()
        except ValueError:
            pass

    raise HTTPException(
        status_code=422,
        detail="Informe o período no formato AAAA ou AAAAMMDD.",
    )


class Filtros:
    def __init__(
        self,
        municipio_codigo: str | None = Query(None),
        ano_inicio: str | None = Query(None),
        ano_fim: str | None = Query(None),
    ):
        self.municipio_codigo = (
            municipio_codigo.strip().zfill(3) if municipio_codigo else None
        )
        self.data_inicio = converter_periodo(ano_inicio, inicio=True)
        self.data_fim = converter_periodo(ano_fim, inicio=False)

        if self.data_inicio and self.data_fim and self.data_inicio > self.data_fim:
            raise HTTPException(
                status_code=422,
                detail="A data inicial não pode ser maior que a final.",
            )

        self.ano_inicio = int(self.data_inicio[:4]) if self.data_inicio else None
        self.ano_fim = int(self.data_fim[:4]) if self.data_fim else None


# ---------------------------------------------------------------------------
# Cache em memória
#
# Cada consulta baixava ~600 mil itens do Supabase e refazia o pandas do zero
# (~27 s por requisição). As tabelas e os dados já preparados passam a ficar em
# memória, por filtro, e pedidos iguais simultâneos compartilham um só cálculo.
# DADOS_CACHE_TTL_SEGUNDOS=0 desliga; POST /recarregar limpa na hora.
# ---------------------------------------------------------------------------
_TTL = ler_inteiro_env("DADOS_CACHE_TTL_SEGUNDOS", TTL_PADRAO_SEGUNDOS)
_cache_tabelas = CacheTTL(
    _TTL, ler_inteiro_env("DADOS_CACHE_MAX_TABELAS", 8, minimo=1)
)
_cache_preparados = CacheTTL(
    _TTL, ler_inteiro_env("DADOS_CACHE_MAX_PREPARADOS", 4, minimo=1)
)

# O que as análises e os gráficos realmente leem de itens_licitacao.
COLUNAS_ITENS = [
    "id_item",
    "codigo_municipio",
    "numero_licitacao",
    "data_licitacao",
    "valor_vencedor",
    "cnpj_vencedor",
]


def _chave(f: Filtros) -> tuple:
    return (f.municipio_codigo, f.data_inicio, f.data_fim)


def _itens_filtrados(f: Filtros) -> pd.DataFrame:
    def carregar() -> pd.DataFrame:
        itens = get_itens_licitacao(
            municipio_codigo=f.municipio_codigo,
            data_inicio=f.data_inicio,
            data_fim=f.data_fim,
            colunas=COLUNAS_ITENS,
        )
        itens["codigo_municipio"] = normalizar_chave(itens["codigo_municipio"])
        itens["cnpj_vencedor"] = normalizar_chave(itens["cnpj_vencedor"])
        itens["data_licitacao"] = pd.to_datetime(
            itens["data_licitacao"], errors="coerce"
        )
        return itens

    return _cache_tabelas.obter(("itens", *_chave(f)), carregar)


def _empresas_dos_itens(f: Filtros, itens: pd.DataFrame) -> pd.DataFrame:
    def carregar() -> pd.DataFrame:
        cnpjs = itens["cnpj_vencedor"].dropna().astype(str).unique().tolist()
        empresas = get_empresas(cnpjs)
        empresas["cnpj"] = normalizar_chave(empresas["cnpj"])
        return empresas

    return _cache_tabelas.obter(("empresas", *_chave(f)), carregar)


def _dotacoes_filtradas(f: Filtros) -> pd.DataFrame:
    def carregar() -> pd.DataFrame:
        dotacoes = get_dotacoes(
            municipio_codigo=f.municipio_codigo,
            data_inicio=f.data_inicio,
            data_fim=f.data_fim,
        )
        dotacoes["codigo_municipio"] = normalizar_chave(dotacoes["codigo_municipio"])
        dotacoes["exercicio_orcamento"] = pd.to_numeric(
            dotacoes["exercicio_orcamento"], errors="coerce"
        )
        return dotacoes

    return _cache_tabelas.obter(("dotacoes", *_chave(f)), carregar)


def _tabelas_brutas(f: Filtros):
    itens = _itens_filtrados(f)
    empresas = _empresas_dos_itens(f, itens)
    dotacoes = _dotacoes_filtradas(f)
    return itens, empresas, dotacoes


def _dados_preparados(f: Filtros):
    def preparar():
        itens, empresas, dotacoes = _tabelas_brutas(f)
        return preparar_dados(itens, dotacoes, empresas)

    return _cache_preparados.obter(_chave(f), preparar)


def _carregar_municipios() -> list[dict]:
    """municipios.json é um envelope OData: {"name", "elements": [...], "links"}."""
    with open("municipios.json", "r", encoding="utf-8") as arquivo:
        conteudo = json.load(arquivo)
    return conteudo["elements"] if isinstance(conteudo, dict) else conteudo


@lru_cache(maxsize=1)
def _municipios_df() -> pd.DataFrame:
    df = pd.DataFrame(_carregar_municipios())
    df["codigo_municipio"] = normalizar_chave(df["codigo_municipio"])
    return df


def _dados_analise_filtrados(
    f: Filtros,
    dados: pd.DataFrame | None = None,
) -> pd.DataFrame:
    if dados is None:
        dados, _ = _dados_preparados(f)

    return aplicar_filtros(
        dados,
        municipio=f.municipio_codigo,
        data_inicio=f.data_inicio,
        data_fim=f.data_fim,
    )


def _df_para_json(df: pd.DataFrame):
    return json.loads(df.to_json(orient="records", force_ascii=False))


@dashboard_router.post("/recarregar", tags=["Admin"])
def recarregar_dados():
    """Limpa o cache em memória (use depois de uma ingestão). Não é exposto pelo nginx."""
    return {
        "status": "cache limpo",
        "tabelas": _cache_tabelas.limpar(),
        "preparados": _cache_preparados.limpar(),
    }


@dashboard_router.get("/municipios")
def listar_municipios():
    with open("municipios.json", "r", encoding="utf-8") as arquivo:
        return json.load(arquivo)


ANALISES = {
    "porte": analisar_por_porte,
    "origem": analisar_origem,
    "origem-por-porte": analisar_origem_por_porte,
    "municipio": analisar_por_municipio,
    "mensal": analisar_mensal,
    "anual": analisar_anual,
    "mpe-anual": analisar_mpe_anual,
}


def _calcular_analise(
    nome: str,
    f: Filtros,
    preparados=None,
):
    if preparados is None:
        preparados = _dados_preparados(f)

    dados, dotacoes_prep = preparados
    dados_f = _dados_analise_filtrados(f, dados)

    if nome == "natureza":
        return analisar_naturezas(dados_f, dotacoes_prep)

    if nome == "diagnostico":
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
    nomes = [*ANALISES.keys(), "natureza", "diagnostico"]
    preparados = _dados_preparados(f)

    return {
        nome.replace("-", "_"): _df_para_json(
            _calcular_analise(nome, f, preparados)
        )
        for nome in nomes
    }


GRAFICOS = {
    "valor-por-porte": (grafico_valor_por_porte, "itens_empresas"),
    "percentual-valor-por-porte": (
        grafico_percentual_valor_por_porte, "itens_empresas"
    ),
    "mpe-vs-demais": (grafico_valor_mpe_vs_demais, "itens_empresas"),
    "empresas-por-porte": (grafico_empresas_por_porte, "itens_empresas"),
    "percentual-empresas-por-porte": (
        grafico_percentual_empresas_por_porte, "itens_empresas"
    ),
    "me-vs-epp": (grafico_me_vs_epp, "itens_empresas"),
    "valor-medio-por-empresa": (grafico_valor_medio_por_empresa, "itens_empresas"),
    "valor-mpe-por-ano": (grafico_valor_mpe_por_ano, "itens_empresas"),
    "evolucao-share-mpe": (grafico_evolucao_shares_mpe, "itens_empresas"),
    "evolucao-participacao-empresas-mpe": (
        grafico_evolucao_participacao_empresas_mpe, "itens_empresas"
    ),
    "crescimento-mpe": (grafico_crescimento_mpe, "itens_empresas"),
    "valor-por-origem": (
        grafico_valor_por_origem_geografica, "itens_empresas_municipios"
    ),
    "percentual-por-origem": (
        grafico_percentual_por_origem_geografica, "itens_empresas_municipios"
    ),
    "valor-por-natureza": (grafico_valor_por_natureza, "dotacoes"),
    "percentual-por-natureza": (
        grafico_percentual_por_natureza, "dotacoes"
    ),
    "valor-mpe-por-natureza": (grafico_valor_mpe_por_natureza, "itens_empresas"),
}


def _gerar_figura(nome: str, f: Filtros):
    func, tipo = GRAFICOS[nome]

    if tipo == "dotacoes":
        dotacoes = _dotacoes_filtradas(f)
        if dotacoes.empty:
            raise HTTPException(404, "Sem dotações para o filtro informado.")
        return func(dotacoes)

    itens = _itens_filtrados(f)
    if itens.empty:
        raise HTTPException(404, "Sem itens para o filtro informado.")

    empresas = _empresas_dos_itens(f, itens)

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
    return [
        {"nome": nome, "rota": f"/graficos/{nome}"}
        for nome in GRAFICOS
    ]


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
