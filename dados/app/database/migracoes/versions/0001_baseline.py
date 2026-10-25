"""Linha de base: tabelas que já existiam antes do Alembic

Até aqui as tabelas eram criadas por Base.metadata.create_all. Num banco que já
as tem, esta migração só garante os índices (CREATE INDEX IF NOT EXISTS); num
banco vazio, cria tudo no formato em que estava. Assim o mesmo `upgrade head`
serve para os dois casos, sem `stamp` manual.

Revision ID: 0001
Revises:
Create Date: 2026-10-25

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0001"
down_revision: Union[str, Sequence[str], None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

INDICES_LEGADOS = {
    "itens_licitacao": {
        "ix_itens_municipio_data": "codigo_municipio, data_licitacao",
        "ix_itens_data": "data_licitacao",
        "ix_itens_municipio_licitacao": "codigo_municipio, numero_licitacao",
        "ix_itens_cnpj_vencedor": "cnpj_vencedor",
    },
    "dotacoes": {
        "ix_dotacoes_municipio_exercicio": "codigo_municipio, exercicio_orcamento",
        "ix_dotacoes_municipio_licitacao": "codigo_municipio, numero_licitacao",
    },
}


def upgrade() -> None:
    existe = sa.inspect(op.get_bind()).has_table

    if not existe("empresas"):
        op.create_table(
            "empresas",
            sa.Column("cnpj", sa.String(), primary_key=True),
            sa.Column("razao_social", sa.String()),
            sa.Column("nome_fantasia", sa.String(), nullable=True),
            sa.Column("situacao_cadastral", sa.String()),
            sa.Column("municipio", sa.String()),
            sa.Column("uf", sa.String()),
            sa.Column("natureza_juridica", sa.String()),
            sa.Column("cnae_principal", sa.String()),
            sa.Column("porte_empresa", sa.String()),
            sa.Column("classificacao_mpe", sa.String()),
        )

    if not existe("itens_licitacao"):
        op.create_table(
            "itens_licitacao",
            sa.Column("id_item", sa.String(), primary_key=True),
            sa.Column("codigo_municipio", sa.String()),
            sa.Column("numero_licitacao", sa.String()),
            sa.Column("numero_sequencial_item", sa.Integer()),
            sa.Column("data_licitacao", sa.Date()),
            sa.Column("descricao_item", sa.String()),
            sa.Column("unidade_medida", sa.String()),
            sa.Column("quantidade", sa.Float()),
            sa.Column("valor_unitario", sa.Float()),
            sa.Column("valor_vencedor", sa.Float()),
            sa.Column("cnpj_vencedor", sa.String(), sa.ForeignKey("empresas.cnpj")),
            sa.Column("tem_dotacao_vinculada", sa.Boolean()),
            sa.Column("tem_empresa_vinculada", sa.Boolean()),
        )

    if not existe("dotacoes"):
        op.create_table(
            "dotacoes",
            sa.Column("id_dotacao", sa.String(), primary_key=True),
            sa.Column("codigo_municipio", sa.String()),
            sa.Column("numero_licitacao", sa.String()),
            sa.Column("exercicio_orcamento", sa.Integer()),
            sa.Column("codigo_elemento_despesa", sa.String()),
            sa.Column("elemento_despesa", sa.String()),
            sa.Column("categoria_despesa", sa.String()),
            sa.Column("valor_dotacao", sa.Float()),
        )

    if not existe("controle_ingestao"):
        op.create_table(
            "controle_ingestao",
            sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
            sa.Column("codigo_municipio", sa.String(3), nullable=False),
            sa.Column("ano", sa.Integer(), nullable=False),
            sa.Column("mes", sa.Integer(), nullable=False),
            sa.Column("data_inicio", sa.Date(), nullable=False),
            sa.Column("data_fim", sa.Date(), nullable=False),
            sa.Column("status", sa.String(20), nullable=False),
            sa.Column("quantidade_empresas", sa.Integer(), nullable=False),
            sa.Column("quantidade_itens", sa.Integer(), nullable=False),
            sa.Column("quantidade_dotacoes", sa.Integer(), nullable=False),
            sa.Column("tentativas", sa.Integer(), nullable=False),
            sa.Column("iniciado_em", sa.DateTime(timezone=True)),
            sa.Column("finalizado_em", sa.DateTime(timezone=True)),
            sa.Column("erro", sa.Text()),
            sa.UniqueConstraint("codigo_municipio", "ano", "mes",
                                name="uq_controle_ingestao_municipio_ano_mes"),
            sa.CheckConstraint("mes BETWEEN 1 AND 12", name="ck_controle_ingestao_mes"),
            sa.CheckConstraint("data_inicio <= data_fim", name="ck_controle_ingestao_datas"),
            sa.CheckConstraint(
                "status IN ('em_andamento', 'concluido', 'sem_dados', 'parcial', 'falhou')",
                name="ck_controle_ingestao_status",
            ),
        )

    for tabela, indices in INDICES_LEGADOS.items():
        for nome, colunas in indices.items():
            op.execute(f'CREATE INDEX IF NOT EXISTS "{nome}" ON "{tabela}" ({colunas})')


def downgrade() -> None:
    # Apaga as tabelas legadas com os dados. Só faz sentido num banco de teste.
    for tabela in ("controle_ingestao", "dotacoes", "itens_licitacao", "empresas"):
        op.drop_table(tabela)
