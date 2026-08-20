from sqlalchemy import (
    Column,
    Integer,
    String,
    Float,
    Date,
    UniqueConstraint
)

from database.db import Base


class LicitacaoItemVencedor(Base):

    __tablename__ = "licitacao_item_vencedor"

    # ========================================================
    # IDENTIFICADOR
    # ========================================================

    id = Column(
        Integer,
        primary_key=True,
        autoincrement=True
    )

    # ========================================================
    # MUNICÍPIO
    # ========================================================

    municipio_codigo = Column(
        String,
        nullable=False
    )

    # ========================================================
    # DADOS DA LICITAÇÃO
    # ========================================================

    numero_licitacao = Column(
        String,
        nullable=False
    )

    data_licitacao = Column(
        Date,
        nullable=True
    )

    # ========================================================
    # DADOS DO ITEM
    # ========================================================

    numero_item = Column(
        Integer,
        nullable=False
    )

    descricao_item = Column(
        String,
        nullable=True
    )

    # ========================================================
    # EMPRESA VENCEDORA
    # ========================================================

    cnpj_vencedor = Column(
        String,
        nullable=False
    )

    nome_empresa = Column(
        String,
        nullable=True
    )

    # ========================================================
    # DADOS OBTIDOS NA BRASILAPI
    # ========================================================

    razao_social = Column(
        String,
        nullable=True
    )

    nome_fantasia = Column(
        String,
        nullable=True
    )

    porte = Column(
        String,
        nullable=True
    )

    situacao_cadastral = Column(
        String,
        nullable=True
    )

    # ========================================================
    # VALORES
    # ========================================================

    valor_vencedor = Column(
        Float,
        nullable=True
    )

    quantidade = Column(
        Float,
        nullable=True
    )

    valor_unitario = Column(
        Float,
        nullable=True
    )

    # ========================================================
    # RESTRIÇÃO DE DUPLICIDADE
    # ========================================================

    __table_args__ = (
        UniqueConstraint(
            "municipio_codigo",
            "numero_licitacao",
            "numero_item",
            "cnpj_vencedor",
            name="uq_licitacao_item_vencedor"
        ),
    )