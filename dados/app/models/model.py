from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    Date,
    DateTime,
    Float,
    ForeignKey,
    ForeignKeyConstraint,
    Index,
    Integer,
    Numeric,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.dialects.postgresql import JSONB

from app.database.db import Base

# Valores monetários: Numeric, nunca Float. A limpeza entrega Decimal.
Dinheiro = Numeric(15, 2)


class Empresa(Base):
    __tablename__ = "empresas"

    cnpj = Column(String, primary_key=True)
    razao_social = Column(String)
    nome_fantasia = Column(String, nullable=True)
    situacao_cadastral = Column(String)
    municipio = Column(String)
    uf = Column(String)
    natureza_juridica = Column(String)
    cnae_principal = Column(String)
    porte_empresa = Column(String)
    classificacao_mpe = Column(String)
    # Campos da nova ingestão (OpenCNPJ). Ficam nulos nas empresas antigas.
    codigo_ibge = Column(String(7))
    data_inicio_atividade = Column(Date)
    opcao_simples = Column(Boolean)
    opcao_mei = Column(Boolean)
    status_consulta = Column(String(30))
    erro_consulta = Column(Text)
    consultado_em = Column(DateTime(timezone=True))

    __table_args__ = (
        Index("ix_empresas_classificacao_mpe", "classificacao_mpe"),
    )


# Tabelas legadas: itens_licitacao e dotacoes vinham da ingestão antiga.
# Continuam aqui enquanto análise, gráficos e KPIs não migram para vw_fato_despesa.
class ItemLicitacao(Base):
    __tablename__ = "itens_licitacao"

    id_item = Column(String, primary_key=True)
    codigo_municipio = Column(String)
    numero_licitacao = Column(String)
    numero_sequencial_item = Column(Integer)
    data_licitacao = Column(Date)
    descricao_item = Column(String)
    unidade_medida = Column(String)
    quantidade = Column(Float)
    valor_unitario = Column(Float)
    valor_vencedor = Column(Float)
    cnpj_vencedor = Column(String, ForeignKey("empresas.cnpj"))
    tem_dotacao_vinculada = Column(Boolean)
    tem_empresa_vinculada = Column(Boolean)

    # Filtros do dashboard (município + período), junção com empresas e com dotações.
    __table_args__ = (
        Index("ix_itens_municipio_data", "codigo_municipio", "data_licitacao"),
        Index("ix_itens_data", "data_licitacao"),
        Index("ix_itens_municipio_licitacao", "codigo_municipio", "numero_licitacao"),
        Index("ix_itens_cnpj_vencedor", "cnpj_vencedor"),
    )


class Dotacao(Base):
    __tablename__ = "dotacoes"

    id_dotacao = Column(String, primary_key=True)
    codigo_municipio = Column(String)
    numero_licitacao = Column(String)
    exercicio_orcamento = Column(Integer)
    codigo_elemento_despesa = Column(String)
    elemento_despesa = Column(String)
    categoria_despesa = Column(String)
    valor_dotacao = Column(Float)

    __table_args__ = (
        Index("ix_dotacoes_municipio_exercicio", "codigo_municipio", "exercicio_orcamento"),
        Index("ix_dotacoes_municipio_licitacao", "codigo_municipio", "numero_licitacao"),
    )


class ControleIngestao(Base):
    __tablename__ = "controle_ingestao"

    id = Column(Integer, primary_key=True, autoincrement=True)
    codigo_municipio = Column(String(3), nullable=False)
    ano = Column(Integer, nullable=False)
    mes = Column(Integer, nullable=False)
    data_inicio = Column(Date, nullable=False)
    data_fim = Column(Date, nullable=False)
    status = Column(String(20), nullable=False, default="em_andamento")
    quantidade_empresas = Column(Integer, nullable=False, default=0)
    quantidade_itens = Column(Integer, nullable=False, default=0)
    quantidade_dotacoes = Column(Integer, nullable=False, default=0)
    quantidade_empenhos = Column(Integer, nullable=False, default=0, server_default="0")
    quantidade_pagamentos = Column(Integer, nullable=False, default=0, server_default="0")
    quantidade_estornos = Column(Integer, nullable=False, default=0, server_default="0")
    valor_pago_liquido = Column(Dinheiro, nullable=False, default=0, server_default="0")
    tentativas = Column(Integer, nullable=False, default=0)
    iniciado_em = Column(DateTime(timezone=True))
    finalizado_em = Column(DateTime(timezone=True))
    erro = Column(Text)

    __table_args__ = (
        UniqueConstraint(
            "codigo_municipio", "ano", "mes",
            name="uq_controle_ingestao_municipio_ano_mes",
        ),
        CheckConstraint("mes BETWEEN 1 AND 12", name="ck_controle_ingestao_mes"),
        CheckConstraint("data_inicio <= data_fim", name="ck_controle_ingestao_datas"),
        CheckConstraint(
            "status IN ('em_andamento', 'concluido', 'sem_dados', 'parcial', 'falhou')",
            name="ck_controle_ingestao_status",
        ),
    )


# ============================================================
# Despesas (nova ingestão: SIM/TCE-CE + OpenCNPJ), já limpas
# ============================================================
# exercicio_orcamento é o ano (2025), não o 202500 enviado ao SIM.
# data_referencia_doc é o mês consultado no SIM, no formato AAAAMM.

class Orgao(Base):
    __tablename__ = "orgaos"

    codigo_municipio = Column(String(3), primary_key=True)
    exercicio_orcamento = Column(Integer, primary_key=True)
    codigo_orgao = Column(String(10), primary_key=True)
    nome_orgao = Column(String)
    codigo_tipo_unidade = Column(String(2))


class UnidadeOrcamentaria(Base):
    __tablename__ = "unidades_orcamentarias"

    codigo_municipio = Column(String(3), primary_key=True)
    exercicio_orcamento = Column(Integer, primary_key=True)
    codigo_orgao = Column(String(10), primary_key=True)
    codigo_unidade_orcamentaria = Column(String(10), primary_key=True)
    nome_unidade = Column(String)

    __table_args__ = (
        ForeignKeyConstraint(
            ["codigo_municipio", "exercicio_orcamento", "codigo_orgao"],
            ["orgaos.codigo_municipio", "orgaos.exercicio_orcamento", "orgaos.codigo_orgao"],
            name="fk_unidades_orgao",
        ),
    )


class Empenho(Base):
    __tablename__ = "empenhos"

    # SHA-1 da chave de 6 campos (município, exercício, órgão, unidade, data, número).
    id_empenho = Column(String(40), primary_key=True)
    codigo_municipio = Column(String(3), nullable=False)
    exercicio_orcamento = Column(Integer, nullable=False)
    codigo_orgao = Column(String(10), nullable=False)
    codigo_unidade_orcamentaria = Column(String(10), nullable=False)
    data_emissao_empenho = Column(Date, nullable=False)
    numero_empenho = Column(String(30), nullable=False)
    data_referencia_doc = Column(String(6), nullable=False)
    cnpj = Column(String(14), ForeignKey("empresas.cnpj", name="fk_empenhos_empresa"), nullable=False)
    nome_negociante = Column(String)
    codigo_natureza = Column(String(8), nullable=False)
    elemento = Column(String(2), nullable=False)
    valor_empenhado = Column(Dinheiro, nullable=False)
    codigo_funcao = Column(String(10))
    codigo_subfuncao = Column(String(10))
    codigo_fonte = Column(String(20))

    __table_args__ = (
        ForeignKeyConstraint(
            ["codigo_municipio", "exercicio_orcamento", "codigo_orgao", "codigo_unidade_orcamentaria"],
            [
                "unidades_orcamentarias.codigo_municipio",
                "unidades_orcamentarias.exercicio_orcamento",
                "unidades_orcamentarias.codigo_orgao",
                "unidades_orcamentarias.codigo_unidade_orcamentaria",
            ],
            name="fk_empenhos_unidade",
        ),
        UniqueConstraint(
            "codigo_municipio", "exercicio_orcamento", "codigo_orgao",
            "codigo_unidade_orcamentaria", "data_emissao_empenho", "numero_empenho",
            name="uq_empenhos_chave",
        ),
        CheckConstraint("valor_empenhado >= 0", name="ck_empenhos_valor"),
        CheckConstraint("codigo_natureza ~ '^[0-9]{8}$'", name="ck_empenhos_natureza"),
        CheckConstraint("elemento = substr(codigo_natureza, 5, 2)", name="ck_empenhos_elemento"),
        CheckConstraint("data_referencia_doc ~ '^[0-9]{6}$'", name="ck_empenhos_referencia"),
        Index("ix_empenhos_municipio_exercicio", "codigo_municipio", "exercicio_orcamento"),
        Index("ix_empenhos_cnpj", "cnpj"),
        Index("ix_empenhos_elemento", "elemento"),
        Index("ix_empenhos_orgao", "codigo_municipio", "codigo_orgao"),
    )


class Pagamento(Base):
    __tablename__ = "pagamentos"

    # SHA-1 da chave de 8 campos (chave do empenho + subempenho + nota).
    id_pagamento = Column(String(40), primary_key=True)
    id_empenho = Column(String(40), ForeignKey("empenhos.id_empenho", name="fk_pagamentos_empenho"), nullable=False)
    codigo_municipio = Column(String(3), nullable=False)
    numero_sub_empenho = Column(String(30), nullable=False)
    numero_nota_pagamento = Column(String(30), nullable=False)
    data_referencia_doc = Column(String(6), nullable=False)
    data_nota_pagamento = Column(Date, nullable=False)
    valor_pago = Column(Dinheiro, nullable=False)
    estornado = Column(Boolean, nullable=False, default=False)

    __table_args__ = (
        CheckConstraint("valor_pago >= 0", name="ck_pagamentos_valor"),
        CheckConstraint("data_referencia_doc ~ '^[0-9]{6}$'", name="ck_pagamentos_referencia"),
        Index("ix_pagamentos_municipio_data", "codigo_municipio", "data_nota_pagamento"),
        Index("ix_pagamentos_municipio_referencia", "codigo_municipio", "data_referencia_doc"),
        Index("ix_pagamentos_empenho", "id_empenho"),
    )


class Estorno(Base):
    __tablename__ = "estornos"

    id_estorno = Column(String(40), primary_key=True)
    # Sem FK de propósito: o estorno pode chegar em outro mês de referência que o
    # pagamento, e o reprocessamento de um mês substitui só os pagamentos dele.
    id_pagamento = Column(String(40), nullable=False)
    codigo_municipio = Column(String(3), nullable=False)
    data_referencia_doc = Column(String(6), nullable=False)
    data_estorno_pagamento = Column(Date)
    justificativa = Column(Text)

    __table_args__ = (
        CheckConstraint("data_referencia_doc ~ '^[0-9]{6}$'", name="ck_estornos_referencia"),
        Index("ix_estornos_pagamento", "id_pagamento"),
        Index("ix_estornos_municipio_referencia", "codigo_municipio", "data_referencia_doc"),
    )


class PendenciaCadastral(Base):
    __tablename__ = "pendencias_cadastrais"

    cnpj = Column(String(14), primary_key=True)
    status_consulta = Column(String(30), nullable=False)
    erro_consulta = Column(Text)
    consultado_em = Column(DateTime(timezone=True))


class RelatorioLimpeza(Base):
    __tablename__ = "relatorios_limpeza"

    id = Column(Integer, primary_key=True, autoincrement=True)
    codigo_municipio = Column(String(3), nullable=False)
    ano = Column(Integer, nullable=False)
    mes = Column(Integer, nullable=False)
    aprovado = Column(Boolean, nullable=False)
    criado_em = Column(DateTime(timezone=True), nullable=False)
    valor_empenhado = Column(Dinheiro)
    valor_pago_bruto = Column(Dinheiro)
    valor_estornado = Column(Dinheiro)
    valor_pago_liquido = Column(Dinheiro)
    quantidade_pagamentos_orfaos = Column(Integer)
    quantidade_divergencias_estorno = Column(Integer)
    quantidade_pendencias_cadastrais = Column(Integer)
    relatorio = Column(JSONB, nullable=False)

    __table_args__ = (
        CheckConstraint("mes BETWEEN 1 AND 12", name="ck_relatorios_limpeza_mes"),
        Index("ix_relatorios_limpeza_mes", "codigo_municipio", "ano", "mes", "criado_em"),
    )


# ============================================================
# PNCP: licitações (contratações) publicadas, já limpas (limpeza/limpar_pncp.py)
# ============================================================

class LicitacaoPNCP(Base):
    __tablename__ = "licitacoes_pncp"

    numero_controle_pncp = Column(String(60), primary_key=True)
    ano_compra = Column(Integer)
    sequencial_compra = Column(Integer)
    numero_compra = Column(String)
    processo = Column(String)
    objeto = Column(Text)
    informacao_complementar = Column(Text)
    modalidade_id = Column(Integer)
    modalidade_nome = Column(String)
    modo_disputa = Column(String)
    amparo_legal = Column(String)
    srp = Column(Boolean, nullable=False, default=False)
    situacao_id = Column(Integer)
    situacao_nome = Column(String)
    valor_estimado = Column(Dinheiro)
    valor_homologado = Column(Dinheiro)
    data_publicacao = Column(DateTime)
    data_abertura_proposta = Column(DateTime)
    data_encerramento_proposta = Column(DateTime)
    data_atualizacao = Column(DateTime)
    orgao_cnpj = Column(String(14), nullable=False)
    orgao_nome = Column(String)
    esfera = Column(String(1))
    poder = Column(String(1))
    unidade_codigo = Column(String)
    unidade_nome = Column(String)
    municipio_nome = Column(String)
    codigo_ibge = Column(String(7))
    uf = Column(String(2))
    link_processo = Column(String)
    carregado_em = Column(DateTime(timezone=True), nullable=False)

    __table_args__ = (
        CheckConstraint("valor_estimado >= 0", name="ck_licitacoes_pncp_estimado"),
        CheckConstraint("valor_homologado >= 0", name="ck_licitacoes_pncp_homologado"),
        Index("ix_licitacoes_pncp_ibge_data", "codigo_ibge", "data_publicacao"),
        Index("ix_licitacoes_pncp_data", "data_publicacao"),
        Index("ix_licitacoes_pncp_modalidade", "modalidade_id"),
        Index("ix_licitacoes_pncp_orgao", "orgao_cnpj"),
    )


# ============================================================
# Referências (carregadas pelas migrações; ver database/referencias.py)
# ============================================================

class RefMunicipio(Base):
    __tablename__ = "ref_municipios"

    codigo_municipio = Column(String(3), primary_key=True)
    nome_municipio = Column(String, nullable=False)
    codigo_ibge = Column(String(7))
    uf = Column(String(2), nullable=False, default="CE", server_default="CE")


class RefNatureza(Base):
    __tablename__ = "ref_naturezas"

    elemento = Column(String(2), primary_key=True)
    categoria_despesa = Column(String, nullable=False)


class RefPorte(Base):
    __tablename__ = "ref_portes"

    porte = Column(String(20), primary_key=True)
    classificacao_mpe = Column(String(20), nullable=False)


# ============================================================
# Base local do CNPJ (dados abertos da Receita Federal)
# ============================================================

class CnpjRfb(Base):
    """Cadastro de CNPJ importado dos dados abertos da RFB (só as UFs escolhidas).

    Alimentada por ingestion/cnpj_local.py. A ingestão consulta aqui antes de
    chamar o OpenCNPJ. Os valores seguem o formato do OpenCNPJ (situação por
    extenso, porte em código, opção Simples/MEI em S/N).
    """
    __tablename__ = "cnpj_rfb"

    cnpj = Column(String(14), primary_key=True)
    cnpj_basico = Column(String(8), nullable=False)
    razao_social = Column(String)
    nome_fantasia = Column(String)
    situacao_cadastral = Column(String)
    municipio = Column(String)
    uf = Column(String(2))
    natureza_juridica = Column(String)
    cnae_principal = Column(String)
    porte_empresa = Column(String(2))
    data_inicio_atividade = Column(Date)
    opcao_simples = Column(String(1))
    opcao_mei = Column(String(1))
    referencia = Column(String(7), nullable=False)  # mês da base da RFB, AAAA-MM

    __table_args__ = (
        Index("ix_cnpj_rfb_basico", "cnpj_basico"),
    )
