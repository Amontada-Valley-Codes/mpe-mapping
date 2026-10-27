from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from app.database.db import Base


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
