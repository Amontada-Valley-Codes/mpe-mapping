import json

import pandas as pd
from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import JSONResponse

from app.analise.analise_pncp import ANALISES_PNCP, executar_analises_pncp, preparar_licitacoes
from app.database.consultas import FiltroLicitacao, contar_licitacoes_pncp, get_licitacoes_pncp
from app.graficos.grafico_pncp import GRAFICOS_PNCP, GraficoIndisponivel, catalogo as catalogo_graficos_pncp, construir as construir_grafico_pncp
from app.ingestion.pncp import ErroValidacaoPNCP, normalizar_data, somente_numeros
from app.kpis.kpis_pncp import calcular_kpis_pncp
from app.service.fluxo_pncp import fluxo_pncp


pncp_router = APIRouter(
    prefix="/pncp",
    tags=["PNCP"],
)

ESFERAS = {"M", "E", "F", "D"}  # municipal, estadual, federal, distrital
TAMANHO_MAXIMO_PAGINA = 100


def _data_iso(valor: str | None) -> str | None:
    """Aceita AAAAMMDD, AAAA-MM-DD ou DD/MM/AAAA (como a ingestão) e devolve AAAA-MM-DD."""
    if valor is None:
        return None
    try:
        data = normalizar_data(valor)
    except ErroValidacaoPNCP as erro:
        raise HTTPException(status_code=422, detail=str(erro)) from None
    return f"{data[:4]}-{data[4:6]}-{data[6:]}"


class FiltrosPNCP:
    def __init__(
        self,
        codigo_ibge: str | None = Query(None, description="Código IBGE do município (7 dígitos)"),
        data_inicio: str | None = Query(None, description="Data de publicação inicial"),
        data_fim: str | None = Query(None, description="Data de publicação final (inclusiva)"),
        modalidade: int | None = Query(None, description="Código da modalidade (6 = pregão eletrônico)"),
        situacao: int | None = Query(None),
        orgao_cnpj: str | None = Query(None),
        esfera: str | None = Query(None, description="M municipal, E estadual, F federal, D distrital"),
    ):
        if codigo_ibge is not None and len(somente_numeros(codigo_ibge)) != 7:
            raise HTTPException(422, "O código IBGE do município deve possuir 7 números.")
        if esfera is not None and esfera.strip().upper() not in ESFERAS:
            raise HTTPException(422, "A esfera deve ser M, E, F ou D.")

        self.filtro = FiltroLicitacao(
            codigo_ibge=somente_numeros(codigo_ibge) if codigo_ibge else None,
            data_inicio=_data_iso(data_inicio),
            data_fim=_data_iso(data_fim),
            modalidade=modalidade,
            situacao=situacao,
            orgao_cnpj=somente_numeros(orgao_cnpj) if orgao_cnpj else None,
            esfera=esfera.strip().upper() if esfera else None,
        )

        if self.filtro.data_inicio and self.filtro.data_fim and self.filtro.data_inicio > self.filtro.data_fim:
            raise HTTPException(422, "A data inicial não pode ser maior que a final.")


def _df_para_json(df: pd.DataFrame):
    # Datas em ISO (o padrão do pandas seria milissegundos desde 1970).
    return json.loads(df.to_json(orient="records", force_ascii=False, date_format="iso"))


def _dados_preparados(f: FiltrosPNCP) -> pd.DataFrame:
    return preparar_licitacoes(get_licitacoes_pncp(f.filtro))


def _subtitulo_pncp(f: FiltrosPNCP) -> str:
    periodo = f"{f.filtro.data_inicio or '...'} a {f.filtro.data_fim or '...'}" if (
        f.filtro.data_inicio or f.filtro.data_fim) else "todo o período"
    return f"PNCP · {periodo} · fonte: pncp.gov.br"


@pncp_router.post("/ingestao")
def ingestao_pncp(
    data_inicio: str = "20260101",
    data_fim: str = "20260131",
    modalidade: list[int] | None = Query(default=None, description="Vazio = todas as modalidades"),
    codigo_ibge: str | None = None,
    uf: str | None = "CE",
    limite_paginas: int | None = Query(default=None, ge=1),
):
    try:
        return fluxo_pncp(
            data_inicial=data_inicio,
            data_final=data_fim,
            modalidades=modalidade,
            uf=uf,
            codigo_municipio_ibge=codigo_ibge,
            limite_paginas=limite_paginas,
        )

    except ValueError as erro:
        raise HTTPException(
            status_code=400,
            detail=str(erro),
        ) from erro

    except Exception:
        raise HTTPException(
            status_code=500,
            detail="Erro interno durante a ingestão do PNCP.",
        ) from None


@pncp_router.get("/licitacoes")
def listar_licitacoes(
    f: FiltrosPNCP = Depends(),
    pagina: int = Query(1, ge=1),
    tamanho: int = Query(20, ge=1, le=TAMANHO_MAXIMO_PAGINA),
):
    licitacoes = get_licitacoes_pncp(f.filtro, limite=tamanho, deslocamento=(pagina - 1) * tamanho)

    return {
        "total": contar_licitacoes_pncp(f.filtro),
        "pagina": pagina,
        "tamanho": tamanho,
        "licitacoes": _df_para_json(licitacoes),
    }


@pncp_router.get("/analise")
def analise_completa(f: FiltrosPNCP = Depends()):
    resultados = executar_analises_pncp(_dados_preparados(f))

    return {
        nome.replace("-", "_"): _df_para_json(resultado)
        for nome, resultado in resultados.items()
    }


@pncp_router.get("/analise/{nome}")
def analise(nome: str, f: FiltrosPNCP = Depends()):
    if nome not in ANALISES_PNCP:
        raise HTTPException(
            404, f"Análise '{nome}' não existe. Use: {', '.join(ANALISES_PNCP)}."
        )

    return _df_para_json(ANALISES_PNCP[nome](_dados_preparados(f)))


@pncp_router.get("/kpis")
def kpis(f: FiltrosPNCP = Depends()):
    return calcular_kpis_pncp(_dados_preparados(f))


@pncp_router.get("/graficos")
def listar_graficos_pncp():
    return catalogo_graficos_pncp()


@pncp_router.get("/graficos/{nome}")
def grafico_pncp(nome: str, f: FiltrosPNCP = Depends()):
    if nome not in GRAFICOS_PNCP:
        raise HTTPException(404, f"Gráfico '{nome}' não existe. Use: {', '.join(GRAFICOS_PNCP)}.")

    dados = _dados_preparados(f)

    def ler(analise: str):
        return ANALISES_PNCP[analise](dados)

    try:
        figura = construir_grafico_pncp(nome, ler, _subtitulo_pncp(f))
    except GraficoIndisponivel as erro:
        raise HTTPException(404, str(erro)) from erro

    return JSONResponse(content=json.loads(figura.to_json()))
