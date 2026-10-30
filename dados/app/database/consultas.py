"""
Camada de consulta da nova ingestão: análise, gráficos e KPIs leem daqui.

Tudo sai do banco (vw_fato_despesa e agregados materializados). Os filtros
viram WHERE com parâmetros vinculados; nenhum valor do usuário é concatenado
no SQL. As funções retornam DataFrames.

As funções de get_db.py continuam servindo as tabelas legadas (itens/dotações).
"""
from dataclasses import dataclass
from datetime import date, timedelta

import pandas as pd
from sqlalchemy import (
    Boolean,
    Column,
    Date,
    Integer,
    MetaData,
    Numeric,
    String,
    Table,
    and_,
    extract,
    func,
    select,
    true,
)

from app.database.db import engine_leitura
from app.models.model import (
    ControleIngestao,
    Empenho,
    Empresa,
    LicitacaoPNCP,
    Orgao,
    Pagamento,
    PendenciaCadastral,
    RefNatureza,
    RelatorioLimpeza,
)

# Views ficam num MetaData próprio: não são tabelas e as migrações é que as criam.
_views = MetaData()

vw_fato_despesa = Table(
    "vw_fato_despesa", _views,
    Column("id_pagamento", String), Column("id_empenho", String),
    Column("codigo_municipio", String), Column("exercicio_orcamento", Integer),
    Column("data_referencia_doc", String), Column("data_pagamento", Date),
    Column("ano_pagamento", Integer), Column("mes_pagamento", Integer),
    Column("data_emissao_empenho", Date), Column("prazo_pagamento_dias", Integer),
    Column("restos_a_pagar", Boolean), Column("codigo_orgao", String), Column("nome_orgao", String),
    Column("codigo_unidade", String), Column("nome_unidade", String),
    Column("codigo_natureza", String), Column("elemento", String), Column("categoria_despesa", String),
    Column("valor_pago", Numeric(15, 2)), Column("valor_empenhado", Numeric(15, 2)),
    Column("cnpj", String), Column("razao_social", String), Column("porte", String),
    Column("classificacao_mpe", String), Column("municipio_empresa", String),
    Column("uf_empresa", String), Column("ibge_empresa", String), Column("origem", String),
    Column("cnae_divisao", String), Column("data_inicio_atividade", Date),
)

mv_despesa_mensal = Table(
    "mv_despesa_mensal", _views,
    Column("codigo_municipio", String), Column("exercicio_orcamento", Integer),
    Column("ano_pagamento", Integer), Column("mes_pagamento", Integer),
    Column("codigo_orgao", String), Column("nome_orgao", String),
    Column("elemento", String), Column("categoria_despesa", String),
    Column("porte", String), Column("classificacao_mpe", String), Column("origem", String),
    Column("valor_pago", Numeric(15, 2)), Column("quantidade_pagamentos", Integer),
    Column("quantidade_empenhos", Integer), Column("quantidade_fornecedores", Integer),
)

mv_fornecedor_ano = Table(
    "mv_fornecedor_ano", _views,
    Column("codigo_municipio", String), Column("cnpj", String), Column("ano_pagamento", Integer),
    Column("razao_social", String), Column("porte", String), Column("classificacao_mpe", String),
    Column("origem", String), Column("valor_pago", Numeric(15, 2)),
    Column("quantidade_pagamentos", Integer), Column("meses_com_pagamento", Integer),
    Column("primeiro_pagamento", Date), Column("ultimo_pagamento", Date),
)

# Dimensões aceitas em resumir_despesa (agrupamento feito no Postgres).
DIMENSOES = (
    "codigo_municipio", "exercicio_orcamento", "ano_pagamento", "mes_pagamento",
    "codigo_orgao", "nome_orgao", "codigo_unidade", "nome_unidade", "elemento",
    "categoria_despesa", "porte", "classificacao_mpe", "origem", "uf_empresa",
    "municipio_empresa", "cnae_divisao", "restos_a_pagar", "cnpj", "razao_social", "ibge_empresa",
)


@dataclass
class FiltroDespesa:
    """
    Filtros comuns do painel. Datas (AAAA-MM-DD ou date) valem para a data do
    pagamento, com fim inclusivo. Listas vazias ou None não filtram.
    """
    municipio: str | None = None
    data_inicio: date | str | None = None
    data_fim: date | str | None = None
    exercicio: int | None = None
    elementos: list[str] | None = None
    orgaos: list[str] | None = None
    portes: list[str] | None = None
    classificacoes: list[str] | None = None
    origens: list[str] | None = None


def _data(valor) -> date | None:
    if valor is None or isinstance(valor, date):
        return valor
    return date.fromisoformat(str(valor)[:10])


def _condicoes_comuns(tabela, filtro: FiltroDespesa) -> list:
    c = tabela.c
    condicoes = []
    if filtro.municipio:
        condicoes.append(c.codigo_municipio == str(filtro.municipio).zfill(3))
    if filtro.exercicio is not None and "exercicio_orcamento" in c:
        condicoes.append(c.exercicio_orcamento == int(filtro.exercicio))
    for campo, valores in (
        ("elemento", filtro.elementos),
        ("codigo_orgao", filtro.orgaos),
        ("porte", filtro.portes),
        ("classificacao_mpe", filtro.classificacoes),
        ("origem", filtro.origens),
    ):
        if valores and campo in c:
            condicoes.append(c[campo].in_([str(v) for v in valores]))
    return condicoes


def _condicoes_fato(filtro: FiltroDespesa) -> list:
    condicoes = _condicoes_comuns(vw_fato_despesa, filtro)
    inicio, fim = _data(filtro.data_inicio), _data(filtro.data_fim)
    if inicio:
        condicoes.append(vw_fato_despesa.c.data_pagamento >= inicio)
    if fim:
        condicoes.append(vw_fato_despesa.c.data_pagamento < fim + timedelta(days=1))
    return condicoes


def _condicoes_mensais(tabela, filtro: FiltroDespesa) -> list:
    """Nos agregados o menor grão é o mês: o período é arredondado para meses inteiros."""
    condicoes = _condicoes_comuns(tabela, filtro)
    competencia = tabela.c.ano_pagamento * 100 + tabela.c.mes_pagamento
    inicio, fim = _data(filtro.data_inicio), _data(filtro.data_fim)
    if inicio:
        condicoes.append(competencia >= inicio.year * 100 + inicio.month)
    if fim:
        condicoes.append(competencia <= fim.year * 100 + fim.month)
    return condicoes


def _consultar(query) -> pd.DataFrame:
    with engine_leitura.connect() as conexao:
        return pd.read_sql(query, conexao)


# ------------------------------------------------------------ fato e agregações

def get_fato_despesa(filtro: FiltroDespesa | None = None, colunas: list[str] | None = None) -> pd.DataFrame:
    """Linhas da vw_fato_despesa (uma por pagamento líquido)."""
    filtro = filtro or FiltroDespesa()
    campos = [vw_fato_despesa.c[nome] for nome in colunas] if colunas else [vw_fato_despesa]
    query = select(*campos).where(and_(true(), *_condicoes_fato(filtro)))
    return _consultar(query.order_by(vw_fato_despesa.c.data_pagamento, vw_fato_despesa.c.id_pagamento))


def resumir_despesa(por: list[str], filtro: FiltroDespesa | None = None) -> pd.DataFrame:
    """
    Agrupa a vw_fato_despesa no Postgres pelas dimensões pedidas e devolve
    valor pago, nº de pagamentos, de empenhos e de fornecedores. Aceita
    qualquer período em dias (usa a view, não os agregados mensais).
    """
    invalidas = set(por) - set(DIMENSOES)
    if invalidas or not por:
        raise ValueError(f"Dimensões inválidas: {sorted(invalidas) or por}; use {DIMENSOES}")
    filtro = filtro or FiltroDespesa()
    c = vw_fato_despesa.c
    grupos = [c[nome] for nome in por]
    query = (
        select(
            *grupos,
            func.sum(c.valor_pago).label("valor_pago"),
            func.count().label("quantidade_pagamentos"),
            func.count(func.distinct(c.id_empenho)).label("quantidade_empenhos"),
            func.count(func.distinct(c.cnpj)).label("quantidade_fornecedores"),
        )
        .where(and_(true(), *_condicoes_fato(filtro)))
        .group_by(*grupos)
        .order_by(*grupos)
    )
    return _consultar(query)


def existe_despesa(filtro: FiltroDespesa | None = None) -> bool:
    """True se há ao menos um pagamento líquido no recorte (para responder 404 sem calcular nada)."""
    filtro = filtro or FiltroDespesa()
    query = select(vw_fato_despesa.c.id_pagamento).where(and_(true(), *_condicoes_fato(filtro))).limit(1)
    with engine_leitura.connect() as conexao:
        return conexao.execute(query).first() is not None


# Dimensões de resumir_pagamentos: pagamentos lidos direto das tabelas, porque a
# vw_fato_despesa não tem os estornados nem a função de governo do empenho.
_DIMENSOES_PAGAMENTO = {
    "porte": func.coalesce(Empresa.porte_empresa, "NÃO INFORMADO"),
    "classificacao_mpe": func.coalesce(Empresa.classificacao_mpe, "NÃO INFORMADO"),
    "elemento": Empenho.elemento,
    "categoria_despesa": func.coalesce(RefNatureza.categoria_despesa, "OUTRA"),
    "codigo_funcao": func.coalesce(Empenho.codigo_funcao, "NÃO INFORMADO"),
    "ano_pagamento": extract("year", Pagamento.data_nota_pagamento),
}


def resumir_pagamentos(por: list[str], filtro: FiltroDespesa | None = None, estornado: bool = False) -> pd.DataFrame:
    """
    Como resumir_despesa, mas lendo pagamentos e empenhos direto das tabelas
    e escolhendo os estornados (estornado=True) ou os líquidos. Usado nas
    análises de estorno e de função de governo. O filtro de origem não se aplica aqui.
    """
    invalidas = set(por) - set(_DIMENSOES_PAGAMENTO)
    if invalidas or not por:
        raise ValueError(f"Dimensões inválidas: {sorted(invalidas) or por}; use {sorted(_DIMENSOES_PAGAMENTO)}")
    filtro = filtro or FiltroDespesa()
    grupos = [_DIMENSOES_PAGAMENTO[nome].label(nome) for nome in por]
    condicoes = [Pagamento.estornado.is_(estornado)]
    if filtro.municipio:
        condicoes.append(Empenho.codigo_municipio == str(filtro.municipio).zfill(3))
    if filtro.exercicio is not None:
        condicoes.append(Empenho.exercicio_orcamento == int(filtro.exercicio))
    for coluna, valores in (
        (Empenho.elemento, filtro.elementos),
        (Empenho.codigo_orgao, filtro.orgaos),
        (_DIMENSOES_PAGAMENTO["porte"], filtro.portes),
        (_DIMENSOES_PAGAMENTO["classificacao_mpe"], filtro.classificacoes),
    ):
        if valores:
            condicoes.append(coluna.in_([str(v) for v in valores]))
    inicio, fim = _data(filtro.data_inicio), _data(filtro.data_fim)
    if inicio:
        condicoes.append(Pagamento.data_nota_pagamento >= inicio)
    if fim:
        condicoes.append(Pagamento.data_nota_pagamento < fim + timedelta(days=1))
    query = (
        select(
            *grupos,
            func.sum(Pagamento.valor_pago).label("valor_pago"),
            func.count().label("quantidade_pagamentos"),
            func.count(func.distinct(Pagamento.id_empenho)).label("quantidade_empenhos"),
            func.count(func.distinct(Empenho.cnpj)).label("quantidade_fornecedores"),
        )
        .select_from(Pagamento)
        .join(Empenho, Empenho.id_empenho == Pagamento.id_empenho)
        .outerjoin(Empresa, Empresa.cnpj == Empenho.cnpj)
        .outerjoin(RefNatureza, RefNatureza.elemento == Empenho.elemento)
        .where(and_(*condicoes))
        .group_by(*grupos)
        .order_by(*grupos)
    )
    return _consultar(query)


def get_despesa_mensal(filtro: FiltroDespesa | None = None, por: list[str] | None = None) -> pd.DataFrame:
    """
    Lê mv_despesa_mensal (rápida; atualizada após cada carga). Com `por`,
    reagrupa no banco por ano, mês e as dimensões pedidas. Ao reagrupar, só
    valor e nº de pagamentos são somáveis; contagens distintas ficam de fora
    (use resumir_despesa para elas).
    """
    filtro = filtro or FiltroDespesa()
    t = mv_despesa_mensal
    condicoes = and_(true(), *_condicoes_mensais(t, filtro))
    if not por:
        return _consultar(select(t).where(condicoes).order_by(t.c.ano_pagamento, t.c.mes_pagamento))
    colunas_mv = {c.name for c in t.columns}
    invalidas = set(por) - colunas_mv
    if invalidas:
        raise ValueError(f"Dimensões inválidas para o agregado mensal: {sorted(invalidas)}")
    grupos = [t.c.ano_pagamento, t.c.mes_pagamento, *[t.c[nome] for nome in por
                                                       if nome not in ("ano_pagamento", "mes_pagamento")]]
    query = (
        select(
            *grupos,
            func.sum(t.c.valor_pago).label("valor_pago"),
            func.sum(t.c.quantidade_pagamentos).label("quantidade_pagamentos"),
        )
        .where(condicoes)
        .group_by(*grupos)
        .order_by(*grupos)
    )
    return _consultar(query)


def get_fornecedores_ano(filtro: FiltroDespesa | None = None) -> pd.DataFrame:
    """Lê mv_fornecedor_ano: um registro por CNPJ, município e ano de pagamento."""
    filtro = filtro or FiltroDespesa()
    t = mv_fornecedor_ano
    condicoes = _condicoes_comuns(t, filtro)
    inicio, fim = _data(filtro.data_inicio), _data(filtro.data_fim)
    if inicio:
        condicoes.append(t.c.ano_pagamento >= inicio.year)
    if fim:
        condicoes.append(t.c.ano_pagamento <= fim.year)
    query = select(t).where(and_(true(), *condicoes)).order_by(t.c.ano_pagamento, t.c.valor_pago.desc())
    return _consultar(query)


# ------------------------------------------------------------ cadastros e qualidade

def get_orgaos(municipio: str | None = None, exercicio: int | None = None) -> pd.DataFrame:
    query = select(Orgao)
    if municipio:
        query = query.where(Orgao.codigo_municipio == str(municipio).zfill(3))
    if exercicio is not None:
        query = query.where(Orgao.exercicio_orcamento == int(exercicio))
    return _consultar(query.order_by(Orgao.codigo_orgao))


def get_empresas(cnpjs: list[str] | None = None) -> pd.DataFrame:
    query = select(Empresa)
    if cnpjs is not None:
        query = query.where(Empresa.cnpj.in_(cnpjs))
    return _consultar(query)


def get_pendencias_cadastrais() -> pd.DataFrame:
    return _consultar(select(PendenciaCadastral).order_by(PendenciaCadastral.cnpj))


def get_controle_ingestao(municipio: str | None = None, ano: int | None = None) -> pd.DataFrame:
    query = select(ControleIngestao)
    if municipio:
        query = query.where(ControleIngestao.codigo_municipio == str(municipio).zfill(3))
    if ano is not None:
        query = query.where(ControleIngestao.ano == int(ano))
    return _consultar(query.order_by(ControleIngestao.ano, ControleIngestao.mes))


def get_ultimos_relatorios(municipio: str | None = None, ano: int | None = None) -> pd.DataFrame:
    """O relatório de limpeza mais recente de cada município/mês (sem o JSON completo)."""
    r = RelatorioLimpeza
    query = (
        select(*[col for col in r.__table__.columns if col.name != "relatorio"])
        .distinct(r.codigo_municipio, r.ano, r.mes)
        .order_by(r.codigo_municipio, r.ano, r.mes, r.criado_em.desc())
    )
    if municipio:
        query = query.where(r.codigo_municipio == str(municipio).zfill(3))
    if ano is not None:
        query = query.where(r.ano == int(ano))
    return _consultar(query)


# ------------------------------------------------------------ PNCP

@dataclass
class FiltroLicitacao:
    """
    Filtros das licitações do PNCP. Datas (AAAA-MM-DD ou date) valem para a
    data de publicação, com fim inclusivo. None não filtra.
    """
    codigo_ibge: str | None = None
    data_inicio: date | str | None = None
    data_fim: date | str | None = None
    modalidade: int | None = None
    situacao: int | None = None
    orgao_cnpj: str | None = None
    esfera: str | None = None  # M municipal, E estadual, F federal, D distrital


def _condicoes_licitacao(filtro: FiltroLicitacao) -> list:
    t = LicitacaoPNCP
    condicoes = []
    if filtro.codigo_ibge:
        condicoes.append(t.codigo_ibge == str(filtro.codigo_ibge))
    if filtro.modalidade is not None:
        condicoes.append(t.modalidade_id == int(filtro.modalidade))
    if filtro.situacao is not None:
        condicoes.append(t.situacao_id == int(filtro.situacao))
    if filtro.orgao_cnpj:
        condicoes.append(t.orgao_cnpj == str(filtro.orgao_cnpj))
    if filtro.esfera:
        condicoes.append(t.esfera == str(filtro.esfera))
    inicio, fim = _data(filtro.data_inicio), _data(filtro.data_fim)
    if inicio:
        condicoes.append(t.data_publicacao >= inicio)
    if fim:
        condicoes.append(t.data_publicacao < fim + timedelta(days=1))
    return condicoes


def get_licitacoes_pncp(
    filtro: FiltroLicitacao | None = None,
    limite: int | None = None,
    deslocamento: int = 0,
) -> pd.DataFrame:
    """Licitações do PNCP, das mais recentes para as mais antigas. Sem limite, traz todas."""
    filtro = filtro or FiltroLicitacao()
    query = (
        select(LicitacaoPNCP)
        .where(and_(true(), *_condicoes_licitacao(filtro)))
        .order_by(LicitacaoPNCP.data_publicacao.desc(), LicitacaoPNCP.numero_controle_pncp)
        .offset(deslocamento)
    )
    if limite is not None:
        query = query.limit(limite)
    return _consultar(query)


def contar_licitacoes_pncp(filtro: FiltroLicitacao | None = None) -> int:
    filtro = filtro or FiltroLicitacao()
    query = select(func.count()).select_from(LicitacaoPNCP).where(
        and_(true(), *_condicoes_licitacao(filtro))
    )
    with engine_leitura.connect() as conexao:
        return conexao.execute(query).scalar_one()
