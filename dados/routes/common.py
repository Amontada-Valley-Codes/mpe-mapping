import json
from functools import lru_cache

import pandas as pd
from fastapi import Query

from database.get_db import get_dotacoes, get_empresas, get_itens_licitacao

from analise.analise import (
    preparar_dados,
    aplicar_filtros,
    normalizar_chave,
    filtrar_por_periodo,
)


@lru_cache(maxsize=1)
def _tabelas_brutas():
    """Lê as tabelas do banco uma única vez e padroniza as chaves de junção."""
    itens = get_itens_licitacao().copy()
    empresas = get_empresas().copy()
    dotacoes = get_dotacoes().copy()

    itens["codigo_municipio"] = normalizar_chave(
        itens["codigo_municipio"]
    )
    itens["cnpj_vencedor"] = normalizar_chave(
        itens["cnpj_vencedor"]
    )
    itens["data_licitacao"] = pd.to_datetime(
        itens["data_licitacao"],
        errors="coerce",
    )

    empresas["cnpj"] = normalizar_chave(empresas["cnpj"])

    dotacoes["codigo_municipio"] = normalizar_chave(
        dotacoes["codigo_municipio"]
    )
    dotacoes["exercicio_orcamento"] = pd.to_numeric(
        dotacoes["exercicio_orcamento"],
        errors="coerce",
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

    df["codigo_municipio"] = normalizar_chave(
        df["codigo_municipio"]
    )

    return df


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
        itens = itens[
            itens["codigo_municipio"] == f.municipio_codigo.strip()
        ]

    return filtrar_por_periodo(
        itens,
        "data_licitacao",
        f.data_inicio,
        f.data_fim,
    )


def _dotacoes_filtradas(f: Filtros):
    _, _, dotacoes = _tabelas_brutas()

    if f.municipio_codigo:
        dotacoes = dotacoes[
            dotacoes["codigo_municipio"]
            == f.municipio_codigo.strip()
        ]

    if f.ano_inicio:
        dotacoes = dotacoes[
            dotacoes["exercicio_orcamento"] >= f.ano_inicio
        ]

    if f.ano_fim:
        dotacoes = dotacoes[
            dotacoes["exercicio_orcamento"] <= f.ano_fim
        ]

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
    return json.loads(
        df.to_json(
            orient="records",
            force_ascii=False,
        )
    )