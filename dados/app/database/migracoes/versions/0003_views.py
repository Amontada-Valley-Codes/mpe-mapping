"""Views analíticas: vw_fato_despesa e agregados materializados

vw_fato_despesa: uma linha por pagamento líquido (estornados ficam fora), com
empenho, empresa, órgão, unidade, natureza e município. É a fonte única de
análise, gráficos e KPIs.

mv_despesa_mensal e mv_fornecedor_ano: agregados para as telas mais pesadas.
Atualize depois de cada carga com app.database.views.atualizar_agregados().

Revision ID: 0003
Revises: 0002
Create Date: 2026-10-25

"""
from typing import Sequence, Union

from alembic import op

revision: str = "0003"
down_revision: Union[str, Sequence[str], None] = "0002"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

VW_FATO_DESPESA = """
CREATE VIEW vw_fato_despesa AS
SELECT
    p.id_pagamento,
    p.id_empenho,
    e.codigo_municipio,
    e.exercicio_orcamento,
    p.data_referencia_doc,
    p.data_nota_pagamento AS data_pagamento,
    EXTRACT(YEAR FROM p.data_nota_pagamento)::int AS ano_pagamento,
    EXTRACT(MONTH FROM p.data_nota_pagamento)::int AS mes_pagamento,
    e.data_emissao_empenho,
    (p.data_nota_pagamento - e.data_emissao_empenho) AS prazo_pagamento_dias,
    (EXTRACT(YEAR FROM p.data_nota_pagamento)::int > e.exercicio_orcamento) AS restos_a_pagar,
    e.codigo_orgao,
    o.nome_orgao,
    e.codigo_unidade_orcamentaria AS codigo_unidade,
    u.nome_unidade,
    e.codigo_natureza,
    e.elemento,
    COALESCE(n.categoria_despesa, 'OUTRA') AS categoria_despesa,
    p.valor_pago,
    e.valor_empenhado,
    e.cnpj,
    emp.razao_social,
    COALESCE(emp.porte_empresa, 'NÃO INFORMADO') AS porte,
    COALESCE(emp.classificacao_mpe, 'NÃO INFORMADO') AS classificacao_mpe,
    emp.municipio AS municipio_empresa,
    emp.uf AS uf_empresa,
    emp.codigo_ibge AS ibge_empresa,
    CASE
        WHEN emp.codigo_ibge IS NULL AND emp.uf IS NULL THEN 'NÃO INFORMADO'
        WHEN emp.codigo_ibge IS NOT NULL AND emp.codigo_ibge = rm.codigo_ibge THEN 'LOCAL'
        WHEN upper(emp.uf) = 'CE' THEN 'CEARÁ'
        ELSE 'OUTRA UF'
    END AS origem,
    NULLIF(left(regexp_replace(COALESCE(emp.cnae_principal, ''), '[^0-9]', '', 'g'), 2), '') AS cnae_divisao,
    emp.data_inicio_atividade
FROM pagamentos p
JOIN empenhos e ON e.id_empenho = p.id_empenho
LEFT JOIN empresas emp ON emp.cnpj = e.cnpj
LEFT JOIN orgaos o
    ON o.codigo_municipio = e.codigo_municipio
   AND o.exercicio_orcamento = e.exercicio_orcamento
   AND o.codigo_orgao = e.codigo_orgao
LEFT JOIN unidades_orcamentarias u
    ON u.codigo_municipio = e.codigo_municipio
   AND u.exercicio_orcamento = e.exercicio_orcamento
   AND u.codigo_orgao = e.codigo_orgao
   AND u.codigo_unidade_orcamentaria = e.codigo_unidade_orcamentaria
LEFT JOIN ref_naturezas n ON n.elemento = e.elemento
LEFT JOIN ref_municipios rm ON rm.codigo_municipio = e.codigo_municipio
WHERE NOT p.estornado
"""

# Chaves sem NULL (COALESCE) para o índice único exigido pelo REFRESH CONCURRENTLY.
MV_DESPESA_MENSAL = """
CREATE MATERIALIZED VIEW mv_despesa_mensal AS
SELECT
    codigo_municipio,
    exercicio_orcamento,
    ano_pagamento,
    mes_pagamento,
    codigo_orgao,
    COALESCE(nome_orgao, '') AS nome_orgao,
    elemento,
    categoria_despesa,
    porte,
    classificacao_mpe,
    origem,
    SUM(valor_pago) AS valor_pago,
    COUNT(*) AS quantidade_pagamentos,
    COUNT(DISTINCT id_empenho) AS quantidade_empenhos,
    COUNT(DISTINCT cnpj) AS quantidade_fornecedores
FROM vw_fato_despesa
GROUP BY 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11
"""

MV_FORNECEDOR_ANO = """
CREATE MATERIALIZED VIEW mv_fornecedor_ano AS
SELECT
    codigo_municipio,
    cnpj,
    ano_pagamento,
    MAX(COALESCE(razao_social, '')) AS razao_social,
    MAX(porte) AS porte,
    MAX(classificacao_mpe) AS classificacao_mpe,
    MAX(origem) AS origem,
    SUM(valor_pago) AS valor_pago,
    COUNT(*) AS quantidade_pagamentos,
    COUNT(DISTINCT mes_pagamento) AS meses_com_pagamento,
    MIN(data_pagamento) AS primeiro_pagamento,
    MAX(data_pagamento) AS ultimo_pagamento
FROM vw_fato_despesa
GROUP BY 1, 2, 3
"""


def upgrade() -> None:
    op.execute(VW_FATO_DESPESA)
    op.execute(MV_DESPESA_MENSAL)
    op.execute(
        "CREATE UNIQUE INDEX ux_mv_despesa_mensal ON mv_despesa_mensal (codigo_municipio, "
        "exercicio_orcamento, ano_pagamento, mes_pagamento, codigo_orgao, nome_orgao, elemento, "
        "categoria_despesa, porte, classificacao_mpe, origem)"
    )
    op.execute("CREATE INDEX ix_mv_despesa_mensal_periodo ON mv_despesa_mensal "
               "(codigo_municipio, ano_pagamento, mes_pagamento)")
    op.execute(MV_FORNECEDOR_ANO)
    op.execute("CREATE UNIQUE INDEX ux_mv_fornecedor_ano ON mv_fornecedor_ano "
               "(codigo_municipio, cnpj, ano_pagamento)")


def downgrade() -> None:
    op.execute("DROP MATERIALIZED VIEW IF EXISTS mv_fornecedor_ano")
    op.execute("DROP MATERIALIZED VIEW IF EXISTS mv_despesa_mensal")
    op.execute("DROP VIEW IF EXISTS vw_fato_despesa")
