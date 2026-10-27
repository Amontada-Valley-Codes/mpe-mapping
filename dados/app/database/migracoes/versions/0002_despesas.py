"""Tabelas de despesas da nova ingestão, referências e colunas novas

Cria orgaos, unidades_orcamentarias, empenhos, pagamentos, estornos,
pendencias_cadastrais, relatorios_limpeza e as tabelas de referência.
Acrescenta em empresas os campos do OpenCNPJ e em controle_ingestao as
contagens da nova carga. As tabelas legadas continuam intactas.

Revision ID: 0002
Revises: 0001
Create Date: 2026-10-25

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB

from app.database.referencias import sincronizar_referencias

revision: str = "0002"
down_revision: Union[str, Sequence[str], None] = "0001"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

DINHEIRO = sa.Numeric(15, 2)

COLUNAS_EMPRESAS = {
    "codigo_ibge": "VARCHAR(7)",
    "data_inicio_atividade": "DATE",
    "opcao_simples": "BOOLEAN",
    "opcao_mei": "BOOLEAN",
    "status_consulta": "VARCHAR(30)",
    "erro_consulta": "TEXT",
    "consultado_em": "TIMESTAMP WITH TIME ZONE",
}

COLUNAS_CONTROLE = {
    "quantidade_empenhos": "INTEGER NOT NULL DEFAULT 0",
    "quantidade_pagamentos": "INTEGER NOT NULL DEFAULT 0",
    "quantidade_estornos": "INTEGER NOT NULL DEFAULT 0",
    "valor_pago_liquido": "NUMERIC(15, 2) NOT NULL DEFAULT 0",
}


def upgrade() -> None:
    # IF NOT EXISTS: o create_all antigo pode ter rodado com o model novo antes da migração.
    for coluna, tipo in COLUNAS_EMPRESAS.items():
        op.execute(f"ALTER TABLE empresas ADD COLUMN IF NOT EXISTS {coluna} {tipo}")
    op.execute("CREATE INDEX IF NOT EXISTS ix_empresas_classificacao_mpe ON empresas (classificacao_mpe)")
    for coluna, tipo in COLUNAS_CONTROLE.items():
        op.execute(f"ALTER TABLE controle_ingestao ADD COLUMN IF NOT EXISTS {coluna} {tipo}")

    op.create_table(
        "ref_municipios",
        sa.Column("codigo_municipio", sa.String(3), primary_key=True),
        sa.Column("nome_municipio", sa.String(), nullable=False),
        sa.Column("codigo_ibge", sa.String(7)),
        sa.Column("uf", sa.String(2), nullable=False, server_default="CE"),
    )
    op.create_table(
        "ref_naturezas",
        sa.Column("elemento", sa.String(2), primary_key=True),
        sa.Column("categoria_despesa", sa.String(), nullable=False),
    )
    op.create_table(
        "ref_portes",
        sa.Column("porte", sa.String(20), primary_key=True),
        sa.Column("classificacao_mpe", sa.String(20), nullable=False),
    )

    op.create_table(
        "orgaos",
        sa.Column("codigo_municipio", sa.String(3), primary_key=True),
        sa.Column("exercicio_orcamento", sa.Integer(), primary_key=True),
        sa.Column("codigo_orgao", sa.String(10), primary_key=True),
        sa.Column("nome_orgao", sa.String()),
        sa.Column("codigo_tipo_unidade", sa.String(2)),
    )
    op.create_table(
        "unidades_orcamentarias",
        sa.Column("codigo_municipio", sa.String(3), primary_key=True),
        sa.Column("exercicio_orcamento", sa.Integer(), primary_key=True),
        sa.Column("codigo_orgao", sa.String(10), primary_key=True),
        sa.Column("codigo_unidade_orcamentaria", sa.String(10), primary_key=True),
        sa.Column("nome_unidade", sa.String()),
        sa.ForeignKeyConstraint(
            ["codigo_municipio", "exercicio_orcamento", "codigo_orgao"],
            ["orgaos.codigo_municipio", "orgaos.exercicio_orcamento", "orgaos.codigo_orgao"],
            name="fk_unidades_orgao",
        ),
    )
    op.create_table(
        "empenhos",
        sa.Column("id_empenho", sa.String(40), primary_key=True),
        sa.Column("codigo_municipio", sa.String(3), nullable=False),
        sa.Column("exercicio_orcamento", sa.Integer(), nullable=False),
        sa.Column("codigo_orgao", sa.String(10), nullable=False),
        sa.Column("codigo_unidade_orcamentaria", sa.String(10), nullable=False),
        sa.Column("data_emissao_empenho", sa.Date(), nullable=False),
        sa.Column("numero_empenho", sa.String(30), nullable=False),
        sa.Column("data_referencia_doc", sa.String(6), nullable=False),
        sa.Column("cnpj", sa.String(14), sa.ForeignKey("empresas.cnpj", name="fk_empenhos_empresa"),
                  nullable=False),
        sa.Column("nome_negociante", sa.String()),
        sa.Column("codigo_natureza", sa.String(8), nullable=False),
        sa.Column("elemento", sa.String(2), nullable=False),
        sa.Column("valor_empenhado", DINHEIRO, nullable=False),
        sa.Column("codigo_funcao", sa.String(10)),
        sa.Column("codigo_subfuncao", sa.String(10)),
        sa.Column("codigo_fonte", sa.String(20)),
        sa.ForeignKeyConstraint(
            ["codigo_municipio", "exercicio_orcamento", "codigo_orgao", "codigo_unidade_orcamentaria"],
            [
                "unidades_orcamentarias.codigo_municipio",
                "unidades_orcamentarias.exercicio_orcamento",
                "unidades_orcamentarias.codigo_orgao",
                "unidades_orcamentarias.codigo_unidade_orcamentaria",
            ],
            name="fk_empenhos_unidade",
        ),
        sa.UniqueConstraint(
            "codigo_municipio", "exercicio_orcamento", "codigo_orgao",
            "codigo_unidade_orcamentaria", "data_emissao_empenho", "numero_empenho",
            name="uq_empenhos_chave",
        ),
        sa.CheckConstraint("valor_empenhado >= 0", name="ck_empenhos_valor"),
        sa.CheckConstraint("codigo_natureza ~ '^[0-9]{8}$'", name="ck_empenhos_natureza"),
        sa.CheckConstraint("elemento = substr(codigo_natureza, 5, 2)", name="ck_empenhos_elemento"),
        sa.CheckConstraint("data_referencia_doc ~ '^[0-9]{6}$'", name="ck_empenhos_referencia"),
    )
    op.create_index("ix_empenhos_municipio_exercicio", "empenhos", ["codigo_municipio", "exercicio_orcamento"])
    op.create_index("ix_empenhos_cnpj", "empenhos", ["cnpj"])
    op.create_index("ix_empenhos_elemento", "empenhos", ["elemento"])
    op.create_index("ix_empenhos_orgao", "empenhos", ["codigo_municipio", "codigo_orgao"])

    op.create_table(
        "pagamentos",
        sa.Column("id_pagamento", sa.String(40), primary_key=True),
        sa.Column("id_empenho", sa.String(40),
                  sa.ForeignKey("empenhos.id_empenho", name="fk_pagamentos_empenho"), nullable=False),
        sa.Column("codigo_municipio", sa.String(3), nullable=False),
        sa.Column("numero_sub_empenho", sa.String(30), nullable=False),
        sa.Column("numero_nota_pagamento", sa.String(30), nullable=False),
        sa.Column("data_referencia_doc", sa.String(6), nullable=False),
        sa.Column("data_nota_pagamento", sa.Date(), nullable=False),
        sa.Column("valor_pago", DINHEIRO, nullable=False),
        sa.Column("estornado", sa.Boolean(), nullable=False),
        sa.CheckConstraint("valor_pago >= 0", name="ck_pagamentos_valor"),
        sa.CheckConstraint("data_referencia_doc ~ '^[0-9]{6}$'", name="ck_pagamentos_referencia"),
    )
    op.create_index("ix_pagamentos_municipio_data", "pagamentos", ["codigo_municipio", "data_nota_pagamento"])
    op.create_index("ix_pagamentos_municipio_referencia", "pagamentos", ["codigo_municipio", "data_referencia_doc"])
    op.create_index("ix_pagamentos_empenho", "pagamentos", ["id_empenho"])

    op.create_table(
        "estornos",
        sa.Column("id_estorno", sa.String(40), primary_key=True),
        sa.Column("id_pagamento", sa.String(40), nullable=False),
        sa.Column("codigo_municipio", sa.String(3), nullable=False),
        sa.Column("data_referencia_doc", sa.String(6), nullable=False),
        sa.Column("data_estorno_pagamento", sa.Date()),
        sa.Column("justificativa", sa.Text()),
        sa.CheckConstraint("data_referencia_doc ~ '^[0-9]{6}$'", name="ck_estornos_referencia"),
    )
    op.create_index("ix_estornos_pagamento", "estornos", ["id_pagamento"])
    op.create_index("ix_estornos_municipio_referencia", "estornos", ["codigo_municipio", "data_referencia_doc"])

    op.create_table(
        "pendencias_cadastrais",
        sa.Column("cnpj", sa.String(14), primary_key=True),
        sa.Column("status_consulta", sa.String(30), nullable=False),
        sa.Column("erro_consulta", sa.Text()),
        sa.Column("consultado_em", sa.DateTime(timezone=True)),
    )

    op.create_table(
        "relatorios_limpeza",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("codigo_municipio", sa.String(3), nullable=False),
        sa.Column("ano", sa.Integer(), nullable=False),
        sa.Column("mes", sa.Integer(), nullable=False),
        sa.Column("aprovado", sa.Boolean(), nullable=False),
        sa.Column("criado_em", sa.DateTime(timezone=True), nullable=False),
        sa.Column("valor_empenhado", DINHEIRO),
        sa.Column("valor_pago_bruto", DINHEIRO),
        sa.Column("valor_estornado", DINHEIRO),
        sa.Column("valor_pago_liquido", DINHEIRO),
        sa.Column("quantidade_pagamentos_orfaos", sa.Integer()),
        sa.Column("quantidade_divergencias_estorno", sa.Integer()),
        sa.Column("quantidade_pendencias_cadastrais", sa.Integer()),
        sa.Column("relatorio", JSONB(), nullable=False),
        sa.CheckConstraint("mes BETWEEN 1 AND 12", name="ck_relatorios_limpeza_mes"),
    )
    op.create_index("ix_relatorios_limpeza_mes", "relatorios_limpeza",
                    ["codigo_municipio", "ano", "mes", "criado_em"])

    sincronizar_referencias(op.get_bind())


def downgrade() -> None:
    for tabela in ("relatorios_limpeza", "pendencias_cadastrais", "estornos", "pagamentos", "empenhos",
                   "unidades_orcamentarias", "orgaos", "ref_portes", "ref_naturezas", "ref_municipios"):
        op.drop_table(tabela)
    for coluna in COLUNAS_CONTROLE:
        op.execute(f"ALTER TABLE controle_ingestao DROP COLUMN IF EXISTS {coluna}")
    op.execute("DROP INDEX IF EXISTS ix_empresas_classificacao_mpe")
    for coluna in COLUNAS_EMPRESAS:
        op.execute(f"ALTER TABLE empresas DROP COLUMN IF EXISTS {coluna}")
