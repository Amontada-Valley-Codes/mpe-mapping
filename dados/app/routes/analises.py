"""
/analise: tabelas prontas (JSON) lidas do banco. Uma rota por análise, cada uma com a sua
documentação (o que faz, colunas e parâmetros), organizadas em seções por assunto no /docs.
"""
import inspect

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import JSONResponse
from urllib.parse import quote

from app.analise.analise import ALIASES, ANALISES, GLOSSARIO, INFO
from app.routes.comum import (
    RESPOSTAS_ERRO,
    Filtros,
    analise_cacheada,
    com_parametros,
    df_para_json,
    exigir_dados,
    parametros_aceitos,
)

analises_router = APIRouter(prefix="/analise")


def _resumo(funcao) -> str:
    """Primeira frase da docstring (até o primeiro ponto), numa linha só."""
    paragrafo = (inspect.getdoc(funcao) or "").split("\n\n")[0].replace("\n", " ")
    return paragrafo.split(". ")[0].rstrip(".") + "."


def _descricao(nome: str, funcao) -> str:
    info = INFO[nome]
    linhas = [inspect.getdoc(funcao) or "", "", "**Colunas devolvidas** (cada item da lista tem estes campos):", "",
              "| coluna | significado |", "|---|---|"]
    linhas += [f"| `{c}` | {GLOSSARIO.get(c, '')} |" for c in info["colunas"]]
    if info.get("obs"):
        linhas += ["", f"**Atenção:** {info['obs']}"]
    parametros = inspect.signature(funcao).parameters
    if "por" in parametros:
        linhas += ["", f"**`por`** (opcional): {', '.join(f'`{v}`' for v in info['por'])}. Padrão `{parametros['por'].default}`."]
    if "top" in parametros:
        linhas += ["", f"**`top`** (opcional): quantas linhas devolver. Padrão `{parametros['top'].default}`."]
    linhas += ["", "Aceita os filtros comuns (município, período, exercício, elemento, órgão e porte). "
               "Sem despesa no recorte: `404`."]
    return "\n".join(linhas)


def _resposta_200(nome: str) -> dict:
    propriedades = {c: {"description": GLOSSARIO.get(c, "")} for c in INFO[nome]["colunas"]}
    return {200: {"description": "Lista de objetos, um por linha da tabela.", "content": {"application/json": {
        "schema": {"type": "array", "items": {"type": "object", "properties": propriedades}}}}}}


def _responder(nome: str, f: Filtros, por: str | None, top: int | None) -> JSONResponse:
    parametros = parametros_aceitos(ANALISES[nome], {"por": por, "top": top}, nome)
    if nome != "diagnostico":
        exigir_dados(f)
    try:
        df = analise_cacheada(nome, f, parametros)
    except ValueError as erro:
        raise HTTPException(422, str(erro)) from erro
    aviso = df.attrs.get("aviso")
    # Cabeçalho HTTP só leva ASCII: o aviso vai codificado como URL (decodifique com decodeURIComponent).
    return JSONResponse(df_para_json(df), headers={"X-Aviso": quote(aviso)} if aviso else None)


def _criar_rota(nome: str, funcao) -> None:
    info = INFO[nome]
    extras = []
    if "por" in inspect.signature(funcao).parameters and info.get("por"):
        valores = info["por"]
        extras.append(inspect.Parameter("por", inspect.Parameter.KEYWORD_ONLY, annotation=str | None, default=Query(
            None, pattern=f"^({'|'.join(valores)})$", description=f"Agrupamento: {', '.join(valores)}.", examples=[valores[0]])))
    if "top" in inspect.signature(funcao).parameters:
        extras.append(inspect.Parameter("top", inspect.Parameter.KEYWORD_ONLY, annotation=int | None, default=Query(
            None, ge=1, le=500, description="Quantidade de linhas.")))

    def rota(**kwargs):
        return _responder(nome, kwargs["f"], kwargs.get("por"), kwargs.get("top"))

    rota.__name__ = f"analise_{nome.replace('-', '_')}"
    analises_router.add_api_route(
        f"/{nome}", com_parametros(rota, extras), methods=["GET"], name=rota.__name__,
        tags=[f"Análises · {info['grupo']}"], summary=_resumo(funcao),
        description=_descricao(nome, funcao), responses={**_resposta_200(nome), **RESPOSTAS_ERRO},
    )


@analises_router.get("/catalogo", tags=["Análises"], summary="Catálogo das análises",
                     description="Lista todas as análises com grupo, descrição, colunas, parâmetros aceitos e a rota.")
def catalogo_analises():
    return [
        {"nome": nome, "grupo": INFO[nome]["grupo"], "descricao": _resumo(funcao),
         "colunas": INFO[nome]["colunas"], "parametros": [p for p in ("por", "top") if p in inspect.signature(funcao).parameters],
         "valores_de_por": INFO[nome].get("por"), "rota": f"/analise/{nome}"}
        for nome, funcao in ANALISES.items()
    ]


@analises_router.get("", tags=["Análises"], summary="Todas as análises de uma vez", responses=RESPOSTAS_ERRO,
                     description="Roda todas as análises com os parâmetros padrão e devolve um objeto "
                                 "`{nome_da_analise: [linhas]}` (hífens viram sublinhado). Pesada: prefira as rotas individuais.")
def analise_completa(f: Filtros = Depends()):
    exigir_dados(f)
    return {nome.replace("-", "_"): df_para_json(analise_cacheada(nome, f, {})) for nome in ANALISES}


for _nome, _funcao in ANALISES.items():
    _criar_rota(_nome, _funcao)


@analises_router.get("/{nome}", include_in_schema=False)
def analise_inexistente(nome: str, f: Filtros = Depends()):
    """Alias antigos (mpe-anual) e erro claro para nomes que não existem."""
    nome = ALIASES.get(nome, nome)
    if nome not in ANALISES:
        raise HTTPException(404, f"A análise '{nome}' não existe. Disponíveis: {sorted(ANALISES)}")
    return _responder(nome, f, None, None)
