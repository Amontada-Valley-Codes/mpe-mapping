"""
Peças compartilhadas pelas rotas: filtros, cache, erros padrão e o texto do /docs.

As rotas ficam divididas por assunto:
    analises.py    /analise/*         tabelas (JSON) prontas para tela
    graficos.py    /graficos/*        figuras do Plotly
    kpis.py        /kpis/*            indicadores com fórmula e cobertura
    referencias.py /municipios, /referencias/*, /recarregar
    ingestao_router.py  /ingestao     carga de dados
"""
import inspect
import json
from datetime import datetime

import pandas as pd
from fastapi import Depends, HTTPException, Query
from pydantic import BaseModel

from app.analise.analise import INFO
from app.database.consultas import FiltroDespesa, existe_despesa
from app.database.referencias import carregar_municipios
from app.graficos.grafico import GRUPOS
from app.kpis.kpis import calcular_kpis
from app.utils.cache import cache_api

# ---------------------------------------------------------------------------
# Texto do /docs
# ---------------------------------------------------------------------------

GUIA_API = """
Mede a **despesa efetivamente paga** a micro e pequenas empresas (MPEs) pelas prefeituras do Ceará, a partir
do SIM/TCE-CE (empenhos, pagamentos e estornos) e do cadastro do OpenCNPJ.

## Como o front deve usar

| Preciso de... | Use | Devolve |
|---|---|---|
| Números grandes do topo do painel | `GET /kpis` ou `GET /kpis/{chave}` | KPIs com valor, unidade, fórmula e cobertura |
| Dados para uma tabela ou para montar o gráfico no front | `GET /analise/{nome}` (catálogo em `GET /analise/catalogo`) | Lista de objetos (JSON) |
| Um gráfico pronto | `GET /graficos/{nome}` (catálogo em `GET /graficos`) | Figura do Plotly (`data` + `layout`) |
| Preencher filtros (municípios, naturezas, portes) | `GET /municipios`, `GET /referencias/*` | Listas de referência |

Os três primeiros leem os **mesmos dados** (a view `vw_fato_despesa`), então os números batem entre as telas.

## Filtros (aceitos por KPIs, análises e gráficos)

| Parâmetro | Exemplo | O que filtra |
|---|---|---|
| `municipio_codigo` | `004` | Município (código do TCE, **não** o IBGE). Sem ele: todos |
| `ano_inicio`, `ano_fim` | `2025` ou `20250131` | Período pela **data do pagamento** (fim inclusivo) |
| `exercicio` | `2025` | Ano do **orçamento** do empenho (filtro alternativo ao período) |
| `elemento` | `30` (repetível) | Natureza: 30, 32, 35, 39, 40, 51, 52 |
| `orgao` | `02` (repetível) | Código do órgão (secretaria) |
| `porte` | `ME` (repetível) | ME, EPP, DEMAIS ou NÃO INFORMADO |

## Convenções das respostas

- **Valores em R$** são números (float, 2 casas). Formate no front com separador brasileiro.
- **Percentuais** vão de 0 a 100 (não de 0 a 1).
- **`null` significa "sem base para calcular"** (ex.: share de uma natureza sem despesa), e não zero. Não trate como 0%.
- **Porte é o do cadastro ATUAL** do OpenCNPJ, e não o da data do pagamento. Toda tela deve exibir essa ressalva.
- **Consulta sem sucesso no OpenCNPJ** vira `NÃO INFORMADO`, nunca é presumida. O KPI `cobertura_cadastral` mostra quanto
  do valor tem porte conhecido; abaixo de 95% avise o usuário.
- Só entram **credores pessoa jurídica (CNPJ)**, sem a Câmara. Os totais não são comparáveis ao portal da transparência.
- **Estornados** ficam fora de todos os valores, exceto na análise `estornos`.

## Erros

| Código | Quando | Corpo |
|---|---|---|
| `404` | O filtro não tem nenhuma despesa, ou a análise/gráfico/KPI não existe, ou falta histórico (ex.: waterfall com 1 ano) | `{"detail": "mensagem clara"}` |
| `422` | Parâmetro inválido (período mal formatado, valor fora da lista em `por`, `ordem`, `modo`...) | `{"detail": "..."}` |

Parâmetros que a rota não declara (veja no `/docs` o que cada uma aceita) são ignorados.

**Aviso sem erro:** análises que exigem histórico respondem `200` com lista vazia e a explicação no cabeçalho
`X-Aviso` (texto codificado como URL; use `decodeURIComponent`).

## Cache

As respostas ficam em memória (padrão 15 min) e são descartadas sozinhas depois de cada carga de dados.
`POST /recarregar` limpa na hora.

> **Mudança de contrato.** A base antiga media itens de licitação; esta mede **pagamentos**. As colunas mudaram
> (`valor_pago`, `porte`, `qtd_pagamentos`... no lugar de `valor_total`, `tipo_empresa`, `quantidade_itens`...).
"""

TAGS = [
    {"name": "KPIs", "description": "Indicadores do painel. Cada um traz **valor, unidade, numerador, denominador, fórmula e a cobertura cadastral** do recorte."},
    *[{"name": f"Análises · {grupo}", "description": descricao} for grupo, descricao in {
        "Panorama": "Visão geral: valor por porte, natureza, município e função de governo.",
        "Órgãos": "Secretarias e unidades orçamentárias: quanto pagam e quanto vai para MPEs.",
        "Tempo": "Séries mensais e anuais, sazonalidade e variações.",
        "Execução e prazos": "Empenhado x pago, prazo de pagamento, restos a pagar, estornos e faixas de valor.",
        "Fornecedores": "Concentração, renovação, perfil e setor econômico dos fornecedores.",
        "Origem geográfica": "De onde são os fornecedores: mesmo município, resto do Ceará ou outras UFs.",
        "Qualidade e conformidade": "Alertas para revisão humana e diagnóstico da qualidade dos dados.",
    }.items() if grupo in {i["grupo"] for i in INFO.values()}],
    {"name": "Análises", "description": "Catálogo das análises e a rota que roda todas de uma vez."},
    {"name": "Gráficos", "description": "Catálogo dos gráficos (título, descrição, análises que cada um lê e parâmetros)."},
    *[{"name": f"Gráficos · {grupo}", "description": f"Figuras do Plotly: {grupo.lower()}. Cada rota devolve `{{data, layout}}`, pronto para `Plotly.newPlot`."} for grupo in GRUPOS],
    {"name": "Referências", "description": "Listas para montar filtros: municípios, naturezas e portes."},
    {"name": "Ingestão", "description": "Carga de dados do TCE-CE e do OpenCNPJ para o banco. Operação administrativa, demorada."},
    {"name": "Admin", "description": "Operação interna (não é exposta pelo nginx)."},
    {"name": "PNCP", "description": "Licitações publicadas no Portal Nacional de Contratações Públicas."},
]

# ---------------------------------------------------------------------------
# Erros e formato padrão
# ---------------------------------------------------------------------------


class Erro(BaseModel):
    detail: str


RESPOSTAS_ERRO = {
    404: {"model": Erro, "description": "Sem despesas para o filtro informado (ou recurso inexistente)."},
    422: {"model": Erro, "description": "Parâmetro inválido."},
}

# ---------------------------------------------------------------------------
# Filtros
# ---------------------------------------------------------------------------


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
    """Filtros do painel, todos aplicados no SQL. Veja a tabela de filtros no topo do /docs."""

    def __init__(
        self,
        municipio_codigo: str | None = Query(None, description="Código do município no TCE (3 dígitos; `4` vira `004`). Não é o IBGE.", examples=["004"]),
        ano_inicio: str | None = Query(None, description="Início do período, pela data do pagamento: `AAAA` (1º de janeiro) ou `AAAAMMDD`.", examples=["2025"]),
        ano_fim: str | None = Query(None, description="Fim do período, inclusivo: `AAAA` (31 de dezembro) ou `AAAAMMDD`.", examples=["2025"]),
        exercicio: int | None = Query(None, description="Ano do orçamento do empenho (diferente do ano do pagamento).", examples=[2025]),
        elemento: list[str] | None = Query(None, description="Elemento de despesa; repita para vários (`?elemento=30&elemento=39`). Valores: 30, 32, 35, 39, 40, 51, 52.", examples=["30"]),
        orgao: list[str] | None = Query(None, description="Código do órgão (secretaria); repita para vários. Veja `/analise/orgao`.", examples=["02"]),
        porte: list[str] | None = Query(None, description="`ME`, `EPP`, `DEMAIS` ou `NÃO INFORMADO`; repita para vários.", examples=["ME"]),
    ):
        self.municipio_codigo = municipio_codigo.strip().zfill(3) if municipio_codigo else None
        self.data_inicio = converter_periodo(ano_inicio, inicio=True)
        self.data_fim = converter_periodo(ano_fim, inicio=False)

        if self.data_inicio and self.data_fim and self.data_inicio > self.data_fim:
            raise HTTPException(
                status_code=422,
                detail="A data inicial não pode ser maior que a final.",
            )

        self.exercicio = exercicio
        self.elementos = elemento
        self.orgaos = orgao
        self.portes = porte

    def filtro(self) -> FiltroDespesa:
        return FiltroDespesa(
            municipio=self.municipio_codigo, data_inicio=self.data_inicio, data_fim=self.data_fim,
            exercicio=self.exercicio, elementos=self.elementos, orgaos=self.orgaos, portes=self.portes,
        )

    def chave(self) -> tuple:
        """Chave do cache: o filtro com as listas viradas em tuplas."""
        return tuple(tuple(v) if isinstance(v, list) else v for v in self.filtro().__dict__.values())

    def subtitulo(self) -> str:
        nomes = {m["codigo_municipio"]: m["nome_municipio"] for m in carregar_municipios()}
        local = nomes.get(self.municipio_codigo, self.municipio_codigo) if self.municipio_codigo else "Todos os municípios"
        if self.data_inicio or self.data_fim:
            periodo = f"pagamentos de {self.data_inicio or 'início'} a {self.data_fim or 'hoje'}"
        elif self.exercicio:
            periodo = f"exercício {self.exercicio}"
        else:
            periodo = "todo o período"
        return f"{local} · {periodo} · Fonte: SIM/TCE-CE e OpenCNPJ"


# ---------------------------------------------------------------------------
# Cache e utilitários
# ---------------------------------------------------------------------------


def df_para_json(df: pd.DataFrame):
    return json.loads(df.to_json(orient="records", force_ascii=False, date_format="iso"))


def exigir_dados(f: Filtros) -> None:
    if not cache_api.obter(("existe", f.chave()), lambda: existe_despesa(f.filtro())):
        raise HTTPException(404, "Sem despesas para o filtro informado.")


def analise_cacheada(nome: str, f: Filtros, parametros: dict) -> pd.DataFrame:
    """Análise lida do banco, guardada em memória por filtro (uma nova carga ou POST /recarregar limpam)."""
    from app.analise.analise import executar_analise

    chave = ("analise", nome, f.chave(), tuple(sorted(parametros.items())))
    return cache_api.obter(chave, lambda: executar_analise(nome, f.filtro(), **parametros))


def kpis_cacheados(f: Filtros, meta: float | None = None) -> dict:
    return cache_api.obter(("kpis", f.chave(), meta), lambda: calcular_kpis(f.filtro(), meta=meta))


def parametros_aceitos(funcao, informados: dict, nome: str) -> dict:
    """Separa os parâmetros opcionais que a função declara; um que ela não conhece é erro 422."""
    aceitos = inspect.signature(funcao).parameters
    dados = {k: v for k, v in informados.items() if v is not None}
    desconhecidos = [k for k in dados if k not in aceitos]
    if desconhecidos:
        raise HTTPException(422, f"'{nome}' não aceita o(s) parâmetro(s): {desconhecidos}")
    return dados


def com_parametros(rota, extras: list[inspect.Parameter]):
    """
    Dá à rota a assinatura (filtros + parâmetros opcionais) para o OpenAPI listar só o que ela aceita.
    `rota` recebe tudo por **kwargs: `f` (os Filtros) e os extras pelo nome.
    """
    base = inspect.Parameter("f", inspect.Parameter.POSITIONAL_OR_KEYWORD, annotation=Filtros, default=Depends())
    rota.__signature__ = inspect.Signature([base, *extras])
    return rota
