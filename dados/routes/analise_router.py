from fastapi import APIRouter, Depends

from analise.analise import (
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

from .common import (
    Filtros,
    _dados_analise_filtrados,
    _dados_preparados,
    _df_para_json,
)


analise_router = APIRouter()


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
        return gerar_diagnostico(
            dados,
            dados_f,
            dotacoes_prep,
        )

    return ANALISES[nome](dados_f)


def _criar_rota_analise(nome: str):
    def rota(f: Filtros = Depends()):
        return _df_para_json(
            _calcular_analise(nome, f)
        )

    rota.__name__ = f"analise_{nome.replace('-', '_')}"

    analise_router.add_api_route(
        f"/analise/{nome}",
        rota,
        methods=["GET"],
        name=rota.__name__,
        tags=["Análises"],
    )


for _nome in [
    *ANALISES.keys(),
    "natureza",
    "diagnostico",
]:
    _criar_rota_analise(_nome)


@analise_router.get(
    "/analise",
    tags=["Análises"],
)
def analise_completa(
    f: Filtros = Depends(),
):
    """Todas as análises de uma vez, em um único JSON."""

    nomes = [
        *ANALISES.keys(),
        "natureza",
        "diagnostico",
    ]

    return {
        nome.replace("-", "_"): _df_para_json(
            _calcular_analise(nome, f)
        )
        for nome in nomes
    }