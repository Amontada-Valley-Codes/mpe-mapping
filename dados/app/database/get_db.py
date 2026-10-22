from datetime import date, timedelta

import pandas as pd
from sqlalchemy import exists, select

from app.database.db import engine
from app.models.model import Empresa, ItemLicitacao, Dotacao


def _consultar(query) -> pd.DataFrame:
    with engine.connect() as conexao:
        return pd.read_sql(query, conexao)


def _filtros_itens(
    municipio_codigo=None,
    data_inicio=None,
    data_fim=None,
):
    filtros = []

    if municipio_codigo:
        filtros.append(ItemLicitacao.codigo_municipio == municipio_codigo)

    if data_inicio:
        filtros.append(ItemLicitacao.data_licitacao >= data_inicio)

    if data_fim:
        fim_exclusivo = (
            date.fromisoformat(data_fim) + timedelta(days=1)
        ).isoformat()
        filtros.append(ItemLicitacao.data_licitacao < fim_exclusivo)

    return filtros


def get_empresas(cnpjs: list[str] | None = None) -> pd.DataFrame:
    query = select(Empresa)
    if cnpjs is not None:
        query = query.where(Empresa.cnpj.in_(cnpjs))
    return _consultar(query)


def get_itens_licitacao(
    municipio_codigo=None,
    data_inicio=None,
    data_fim=None,
    colunas: list[str] | None = None,
) -> pd.DataFrame:
    """
    `colunas` limita o que vem do banco. A tabela tem ~600 mil linhas e textos
    longos (descricao_item); as análises só usam as chaves, a data e o valor.
    """
    campos = (
        [getattr(ItemLicitacao, nome) for nome in colunas]
        if colunas
        else [ItemLicitacao]
    )
    query = select(*campos).where(
        *_filtros_itens(municipio_codigo, data_inicio, data_fim)
    )
    return _consultar(query)


def get_dotacoes(
    municipio_codigo=None,
    data_inicio=None,
    data_fim=None,
) -> pd.DataFrame:
    query = select(Dotacao)

    if municipio_codigo:
        query = query.where(Dotacao.codigo_municipio == municipio_codigo)
    if data_inicio:
        query = query.where(Dotacao.exercicio_orcamento >= int(data_inicio[:4]))
    if data_fim:
        query = query.where(Dotacao.exercicio_orcamento <= int(data_fim[:4]))

    periodo_parcial = (
        (data_inicio is not None and data_inicio[5:] != "01-01")
        or (data_fim is not None and data_fim[5:] != "12-31")
    )
    if periodo_parcial:
        subconsulta = (
            select(1)
            .select_from(ItemLicitacao)
            .where(
                ItemLicitacao.codigo_municipio == Dotacao.codigo_municipio,
                ItemLicitacao.numero_licitacao == Dotacao.numero_licitacao,
                *_filtros_itens(data_inicio=data_inicio, data_fim=data_fim),
            )
        )
        query = query.where(exists(subconsulta))

    return _consultar(query)


def get_db(
    municipio_codigo=None,
    data_inicio=None,
    data_fim=None,
) -> dict[str, pd.DataFrame]:
    itens = get_itens_licitacao(municipio_codigo, data_inicio, data_fim)
    cnpjs = itens["cnpj_vencedor"].dropna().astype(str).unique().tolist()

    return {
        "empresas": get_empresas(cnpjs),
        "itens_licitacao": itens,
        "dotacoes": get_dotacoes(municipio_codigo, data_inicio, data_fim),
    }


def get_itens_com_empresa(
    municipio_codigo=None,
    data_inicio=None,
    data_fim=None,
) -> pd.DataFrame:
    query = (
        select(ItemLicitacao, Empresa)
        .join(Empresa, ItemLicitacao.cnpj_vencedor == Empresa.cnpj)
        .where(*_filtros_itens(municipio_codigo, data_inicio, data_fim))
    )
    return _consultar(query)


def get_dados_analise(
    municipio_codigo=None,
    data_inicio=None,
    data_fim=None,
) -> pd.DataFrame:
    dados = get_db(municipio_codigo, data_inicio, data_fim)
    itens = dados["itens_licitacao"]
    empresas = dados["empresas"]
    dotacoes = dados["dotacoes"]

    df = itens.merge(
        empresas,
        left_on="cnpj_vencedor",
        right_on="cnpj",
        how="left",
    )

    dotacoes_agg = (
        dotacoes
        .groupby(["codigo_municipio", "numero_licitacao"], as_index=False)
        .agg(
            valor_dotacao_total=("valor_dotacao", "sum"),
            qtd_dotacoes=("id_dotacao", "count"),
            exercicio_orcamento=("exercicio_orcamento", "max"),
            categorias_despesa=(
                "categoria_despesa",
                lambda s: "; ".join(sorted(set(s.dropna()))),
            ),
        )
    )

    return df.merge(
        dotacoes_agg,
        on=["codigo_municipio", "numero_licitacao"],
        how="left",
    )
