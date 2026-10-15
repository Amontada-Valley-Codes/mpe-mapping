# models.py
from sqlalchemy import Column, String, Float, Integer, Boolean, Date, ForeignKey
from dados.database.db import Base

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
    id_item = Column(Integer, primary_key=True, autoincrement=True)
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