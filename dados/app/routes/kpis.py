"""/kpis: indicadores com fórmula, numerador, denominador e cobertura cadastral."""
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field

from app.routes.comum import RESPOSTAS_ERRO, Filtros, exigir_dados, kpis_cacheados

kpis_router = APIRouter(prefix="/kpis", tags=["KPIs"])


class Kpi(BaseModel):
    id: str = Field(description="Código do KPI no backlog (KPI-01...). O KPI-04 tem 7 itens, um por natureza.", examples=["KPI-01"])
    chave: str = Field(description="Identificador estável, seguro para URL (`/kpis/{chave}`).", examples=["share_financeiro_mpe"])
    nome: str = Field(examples=["Share financeiro das MPEs"])
    valor: float | None = Field(description="Valor do indicador. `null` = sem base para calcular (não é zero).", examples=[36.05])
    unidade: str = Field(description="`%`, `p.p.`, `dias`, `R$`, `fornecedores` ou pontos.", examples=["%"])
    numerador: float | None = Field(None, description="Parte da fórmula (quando o KPI é uma razão).")
    denominador: float | None = Field(None, description="Base da fórmula (quando o KPI é uma razão).")
    formula: str = Field(description="Fórmula em texto, para exibir ao usuário.")
    cobertura: float | None = Field(description="Cobertura cadastral do recorte (%): o KPI só deve ser lido com este número ao lado.")
    detalhes: dict | None = Field(None, description="Extras do KPI (variação em p.p., tendência, mediana, ressalvas, avisos...).")


class KpisResposta(BaseModel):
    cobertura_cadastral: float | None = Field(description="% do valor pago com porte conhecido (KPI-05).")
    alerta_cobertura: bool = Field(description="`true` se a cobertura está abaixo de 95%: avise que os shares podem estar distorcidos.")
    ressalva: str = Field(description="Texto para exibir junto aos KPIs (porte é o cadastro atual).")
    kpis: list[Kpi]


CATALOGO = """
| Código | Chave | O que mede |
|---|---|---|
| KPI-01 | `share_financeiro_mpe` | % do valor pago que vai para MPEs (principal indicador). Em `detalhes`: versão sobre o total com porte conhecido, variação em p.p. e tendência |
| KPI-02 | `share_fornecedores_mpe` | % dos fornecedores (CNPJs distintos) que são MPEs |
| KPI-03 | `share_pagamentos_mpe` | % dos pagamentos (quantidade) feitos a MPEs |
| KPI-04 | `share_mpe_natureza_{30,32,35,39,40,51,52}` | % para MPEs em cada natureza de despesa (`null` se não houve despesa) |
| KPI-05 | `cobertura_cadastral` | % do valor com porte conhecido (alerta abaixo de 95%) |
| KPI-06 | `share_empenhado_mpe` | % do valor **empenhado** para MPEs (compromisso assumido) |
| KPI-07 | `variacao_share_mpe` | Variação do share MPE contra o ano anterior (p.p.) |
| KPI-08 | `taxa_execucao_mpe_vs_demais` | Diferença (p.p.) entre a taxa de execução (pago ÷ empenhado) de MPEs e Demais |
| KPI-09 | `prazo_mediano_gap` | Prazo mediano de pagamento das MPEs (dias) e o gap contra as Demais |
| KPI-10 | `participacao_mpes_locais` | % do valor que vai para MPEs do próprio município |
| KPI-11 | `ticket_medio_mpe`, `ticket_medio_outros` | Valor médio por pagamento (e por fornecedor / mediana em `detalhes`) |
| KPI-12 | `concentracao_hhi` | Concentração de fornecedores (HHI de 0 a 10.000; acima de 2.500 = concentrado) |
| KPI-13 | `novos_fornecedores_mpe` | MPEs que receberam pela primeira vez no ano e a retenção. Exige 2 anos |
| KPI-14 | `taxa_estorno` | % estornado sobre o pago bruto |
| KPI-15 | `restos_a_pagar_mpe` | % dos restos a pagar (pagos em ano posterior) destinados a MPEs |
| KPI-16 | `share_mpe_ate_80_mil` | % para MPEs nos empenhos de até R$ 80 mil (proxy da LC 123/2006, art. 48, I) |
| KPI-17 | `orgaos_acima_da_meta` | % dos órgãos com share MPE acima da meta (`meta`, padrão 25%) |
"""


@kpis_router.get("", response_model=KpisResposta, responses=RESPOSTAS_ERRO, summary="Todos os KPIs",
                 description="Calcula todos os indicadores do recorte, de uma vez.\n\nCada KPI traz **valor, unidade, numerador, "
                             "denominador, fórmula e cobertura cadastral**. Exiba a `cobertura_cadastral` junto, e o `alerta_cobertura` "
                             "quando for `true`.\n\n" + CATALOGO)
def listar_kpis(f: Filtros = Depends(), meta: float | None = Query(None, ge=0, le=100, description="Meta de share MPE por órgão, em % (KPI-17). Padrão 25.")):
    exigir_dados(f)
    return kpis_cacheados(f, meta)


@kpis_router.get("/{chave}", response_model=Kpi, responses=RESPOSTAS_ERRO, summary="Um KPI pela chave",
                 description="Devolve só um indicador (para um cartão), pela `chave` (ex.: `share_financeiro_mpe`, "
                             "`share_mpe_natureza_30`). As chaves estão no catálogo de `GET /kpis`. `404` se a chave não existir.")
def obter_kpi(chave: str, f: Filtros = Depends(), meta: float | None = Query(None, ge=0, le=100, description="Meta do KPI-17, em %.")):
    exigir_dados(f)
    kpis = {k["chave"]: k for k in kpis_cacheados(f, meta)["kpis"]}
    if chave not in kpis:
        raise HTTPException(404, f"O KPI '{chave}' não existe. Disponíveis: {sorted(kpis)}")
    return kpis[chave]
