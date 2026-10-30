"""Tabela licitacoes_pncp: licitações publicadas no PNCP, já limpas

Uma linha por contratação (numeroControlePNCP). Recebe a saída de
limpeza/limpar_pncp.py, gravada por database/loader.salvar_licitacoes_pncp.

Revision ID: 0004
Revises: 0003
Create Date: 2026-10-27

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0004"
down_revision: Union[str, Sequence[str], None] = "0003"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

DINHEIRO = sa.Numeric(15, 2)


def upgrade() -> None:
    op.create_table(
        "licitacoes_pncp",
        sa.Column("numero_controle_pncp", sa.String(60), primary_key=True),
        sa.Column("ano_compra", sa.Integer()),
        sa.Column("sequencial_compra", sa.Integer()),
        sa.Column("numero_compra", sa.String()),
        sa.Column("processo", sa.String()),
        sa.Column("objeto", sa.Text()),
        sa.Column("informacao_complementar", sa.Text()),
        sa.Column("modalidade_id", sa.Integer()),
        sa.Column("modalidade_nome", sa.String()),
        sa.Column("modo_disputa", sa.String()),
        sa.Column("amparo_legal", sa.String()),
        sa.Column("srp", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("situacao_id", sa.Integer()),
        sa.Column("situacao_nome", sa.String()),
        sa.Column("valor_estimado", DINHEIRO),
        sa.Column("valor_homologado", DINHEIRO),
        sa.Column("data_publicacao", sa.DateTime()),
        sa.Column("data_abertura_proposta", sa.DateTime()),
        sa.Column("data_encerramento_proposta", sa.DateTime()),
        sa.Column("data_atualizacao", sa.DateTime()),
        sa.Column("orgao_cnpj", sa.String(14), nullable=False),
        sa.Column("orgao_nome", sa.String()),
        sa.Column("esfera", sa.String(1)),
        sa.Column("poder", sa.String(1)),
        sa.Column("unidade_codigo", sa.String()),
        sa.Column("unidade_nome", sa.String()),
        sa.Column("municipio_nome", sa.String()),
        sa.Column("codigo_ibge", sa.String(7)),
        sa.Column("uf", sa.String(2)),
        sa.Column("link_processo", sa.String()),
        sa.Column("carregado_em", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("valor_estimado >= 0", name="ck_licitacoes_pncp_estimado"),
        sa.CheckConstraint("valor_homologado >= 0", name="ck_licitacoes_pncp_homologado"),
    )
    op.create_index("ix_licitacoes_pncp_ibge_data", "licitacoes_pncp", ["codigo_ibge", "data_publicacao"])
    op.create_index("ix_licitacoes_pncp_data", "licitacoes_pncp", ["data_publicacao"])
    op.create_index("ix_licitacoes_pncp_modalidade", "licitacoes_pncp", ["modalidade_id"])
    op.create_index("ix_licitacoes_pncp_orgao", "licitacoes_pncp", ["orgao_cnpj"])


def downgrade() -> None:
    op.drop_table("licitacoes_pncp")
