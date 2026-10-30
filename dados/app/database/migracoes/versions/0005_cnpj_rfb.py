"""Tabela cnpj_rfb: cadastro de CNPJ importado dos dados abertos da Receita

Preenchida por ingestion/cnpj_local.py. A ingestão consulta esta tabela antes
do OpenCNPJ, para não depender do limite de requisições da API.

Revision ID: 0005
Revises: 0004
Create Date: 2026-10-29

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0005"
down_revision: Union[str, Sequence[str], None] = "0004"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "cnpj_rfb",
        sa.Column("cnpj", sa.String(14), primary_key=True),
        sa.Column("cnpj_basico", sa.String(8), nullable=False),
        sa.Column("razao_social", sa.String()),
        sa.Column("nome_fantasia", sa.String()),
        sa.Column("situacao_cadastral", sa.String()),
        sa.Column("municipio", sa.String()),
        sa.Column("uf", sa.String(2)),
        sa.Column("natureza_juridica", sa.String()),
        sa.Column("cnae_principal", sa.String()),
        sa.Column("porte_empresa", sa.String(2)),
        sa.Column("data_inicio_atividade", sa.Date()),
        sa.Column("opcao_simples", sa.String(1)),
        sa.Column("opcao_mei", sa.String(1)),
        sa.Column("referencia", sa.String(7), nullable=False),
    )
    op.create_index("ix_cnpj_rfb_basico", "cnpj_rfb", ["cnpj_basico"])


def downgrade() -> None:
    op.drop_table("cnpj_rfb")
