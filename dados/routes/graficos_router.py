import json

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import JSONResponse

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

from .common import (
    Filtros,
    _tabelas_brutas,
    _itens_filtrados,
    _dotacoes_filtradas,
    _municipios_df,
)


graficos_router = APIRouter()


GRAFICOS = {
    "valor-por-porte": (
        grafico_valor_por_porte,
        "itens_empresas",
    ),
    "percentual-valor-por-porte": (
        grafico_percentual_valor_por_porte,
        "itens_empresas",
    ),
    "mpe-vs-demais": (
        grafico_valor_mpe_vs_demais,
        "itens_empresas",
    ),
    "empresas-por-porte": (
        grafico_empresas_por_porte,
        "itens_empresas",
    ),
    "percentual-empresas-por-porte": (
        grafico_percentual_empresas_por_porte,
        "itens_empresas",
    ),
    "me-vs-epp": (
        grafico_me_vs_epp,
        "itens_empresas",
    ),
    "valor-medio-por-empresa": (
        grafico_valor_medio_por_empresa,
        "itens_empresas",
    ),
    "valor-mpe-por-ano": (
        grafico_valor_mpe_por_ano,
        "itens_empresas",
    ),
    "evolucao-share-mpe": (
        grafico_evolucao_shares_mpe,
        "itens_empresas",
    ),
    "evolucao-participacao-empresas-mpe": (
        grafico_evolucao_participacao_empresas_mpe,
        "itens_empresas",
    ),
    "crescimento-mpe": (
        grafico_crescimento_mpe,
        "itens_empresas",
    ),
    "valor-por-origem": (
        grafico_valor_por_origem_geografica,
        "itens_empresas_municipios",
    ),
    "percentual-por-origem": (
        grafico_percentual_por_origem_geografica,
        "itens_empresas_municipios",
    ),
    "valor-por-natureza": (
        grafico_valor_por_natureza,
        "dotacoes",
    ),
    "percentual-por-natureza": (
        grafico_percentual_por_natureza,
        "dotacoes",
    ),
    "valor-mpe-por-natureza": (
        grafico_valor_mpe_por_natureza,
        "itens_empresas",
    ),
}


def _gerar_figura(nome: str, f: Filtros):
    func, tipo = GRAFICOS[nome]

    _, empresas, _ = _tabelas_brutas()

    if tipo == "dotacoes":
        dotacoes = _dotacoes_filtradas(f)

        if dotacoes.empty:
            raise HTTPException(
                404,
                "Sem dotações para o filtro informado.",
            )

        return func(dotacoes)

    itens = _itens_filtrados(f)

    if itens.empty:
        raise HTTPException(
            404,
            "Sem itens para o filtro informado.",
        )

    if tipo == "itens_empresas_municipios":
        return func(
            itens,
            empresas,
            _municipios_df(),
        )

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

        return JSONResponse(
            content=json.loads(fig.to_json())
        )

    rota.__name__ = f"grafico_{nome.replace('-', '_')}"

    graficos_router.add_api_route(
        f"/graficos/{nome}",
        rota,
        methods=["GET"],
        name=rota.__name__,
        tags=["Gráficos"],
    )

    return rota


_rotas_graficos = {
    nome: _criar_rota_grafico(nome)
    for nome in GRAFICOS
}


@graficos_router.get(
    "/graficos",
    tags=["Gráficos"],
)
def listar_graficos():
    """Catálogo dos gráficos disponíveis."""
    return [
        {
            "nome": nome,
            "rota": f"/graficos/{nome}",
        }
        for nome in GRAFICOS
    ]


ROTAS_LEGADAS = {
    "/graficos_coluna": "valor-por-porte",
    "/graficos_pizza": "empresas-por-porte",
    "/graficos_valor_por_natureza": "valor-por-natureza",
}


for _caminho, _nome in ROTAS_LEGADAS.items():
    graficos_router.add_api_route(
        _caminho,
        _rotas_graficos[_nome],
        methods=["GET"],
        include_in_schema=False,
    )