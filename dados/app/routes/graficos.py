"""
/graficos: figuras do Plotly (JSON `{data, layout}`). Cada gráfico lê análises (nunca recalcula dados)
e tem a sua rota, organizada em seções por assunto no /docs. O catálogo diz o que cada um mostra.
"""
import inspect
import json

from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import JSONResponse
from pydantic import BaseModel

from app.graficos.grafico import (
    GRAFICOS,
    GRUPO_DE,
    PARAMETROS_EXPOSTOS,
    GraficoIndisponivel,
    analises_usadas,
    catalogo,
    construir,
)
from app.routes.comum import (
    RESPOSTAS_ERRO,
    Filtros,
    analise_cacheada,
    com_parametros,
    exigir_dados,
    kpis_cacheados,
    parametros_aceitos,
)

graficos_router = APIRouter(prefix="/graficos")

QUERY_EXTRAS = {
    "top": (int | None, dict(ge=1, le=200, description="Quantos itens mostrar (ex.: os N maiores).")),
    "ordem": (str | None, dict(pattern="^(maiores|menores)$", description="`maiores` ou `menores` (ranking-orgaos).")),
    "modo": (str | None, dict(pattern="^(valor|share)$", description="`valor` (R$) ou `share` (% do mês) (heatmap-mes-natureza).")),
}


class ParametroGrafico(BaseModel):
    nome: str
    padrao: str | int | float | bool | None = None


class GraficoCatalogo(BaseModel):
    nome: str
    grupo: str
    titulo: str
    descricao: str
    rota: str
    analises: list[str]
    parametros: list[ParametroGrafico]


@graficos_router.get("", tags=["Gráficos"], summary="Catálogo dos gráficos", response_model=list[GraficoCatalogo],
                     description="Lista todos os gráficos: grupo, título, descrição, as análises (`/analise/{nome}`) que cada um lê "
                                 "e os parâmetros opcionais. Útil para montar um menu de gráficos no front.")
def listar_graficos():
    return catalogo()


def _gerar_figura(nome: str, f: Filtros, opcoes: dict):
    def ler(analise: str, **parametros):
        if analise == "kpis":
            return kpis_cacheados(f)
        return analise_cacheada(analise, f, parametros)

    return construir(nome, ler, f.subtitulo(), **opcoes)


def _criar_rota(nome: str) -> None:
    construtor, titulo, descricao = GRAFICOS[nome]
    declarados = inspect.signature(construtor).parameters
    extras = [
        inspect.Parameter(p, inspect.Parameter.KEYWORD_ONLY, annotation=QUERY_EXTRAS[p][0], default=Query(None, **QUERY_EXTRAS[p][1]))
        for p in PARAMETROS_EXPOSTOS if p in declarados
    ]

    def rota(**kwargs):
        f = kwargs["f"]
        opcoes = parametros_aceitos(construtor, {p: kwargs.get(p) for p in PARAMETROS_EXPOSTOS}, nome)
        exigir_dados(f)
        try:
            fig = _gerar_figura(nome, f, opcoes)
        except GraficoIndisponivel as erro:
            raise HTTPException(404, str(erro)) from erro
        except ValueError as erro:
            raise HTTPException(422, str(erro)) from erro
        return JSONResponse(content=json.loads(fig.to_json()))

    rota.__name__ = f"grafico_{nome.replace('-', '_')}"
    texto = [descricao, "", f"**Lê as análises:** {', '.join(f'`/analise/{a}`' if a != 'kpis' else '`/kpis`' for a in analises_usadas(nome))}.", "",
             "Devolve a figura do Plotly (`{data, layout}`), com título, subtítulo (município, período, fonte), "
             "cores fixas por porte e a ressalva do porte cadastral atual. Aceita os filtros comuns; "
             "sem despesa no recorte, ou sem dados suficientes para este gráfico: `404`."]
    graficos_router.add_api_route(
        f"/{nome}", com_parametros(rota, extras), methods=["GET"], name=rota.__name__, tags=[f"Gráficos · {GRUPO_DE[nome]}"],
        summary=titulo, description="\n".join(texto), responses={
            200: {"description": "Figura do Plotly: `{data: [...], layout: {...}}`.", "content": {"application/json": {
                "schema": {"type": "object", "properties": {"data": {"type": "array", "items": {"type": "object"}},
                                                             "layout": {"type": "object"}}}}}}, **RESPOSTAS_ERRO},
    )
    return rota


_rotas = {nome: _criar_rota(nome) for nome in GRAFICOS}

# Rotas antigas, mantidas para quem ainda as chama (ficam fora do /docs).
ROTAS_LEGADAS = {
    "/graficos_coluna": "valor-por-porte",
    "/graficos_pizza": "empresas-por-porte",
    "/graficos_valor_por_natureza": "valor-por-natureza",
}
legado_router = APIRouter()


def _alias(rota):
    def alias(**kwargs):
        return rota(**kwargs)

    return alias


for _caminho, _nome in ROTAS_LEGADAS.items():
    legado_router.add_api_route(_caminho, com_parametros(_alias(_rotas[_nome]), []), methods=["GET"], include_in_schema=False)
