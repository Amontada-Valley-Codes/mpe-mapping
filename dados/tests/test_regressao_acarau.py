"""
Regressão com o caso real validado no README da ingestão (Acaraú, orçamento 2025, 7 elementos,
referências de jan/2025 a set/2026): coleta ao vivo -> limpeza -> banco -> KPIs.

Consulta o TCE-CE e o OpenCNPJ (uns 2 minutos), por isso só roda com RODAR_REDE=1 e TEST_DATABASE_URL:

    cd dados && RODAR_REDE=1 TEST_DATABASE_URL=postgresql://... .venv/bin/python -m pytest tests/test_regressao_acarau.py -q

Os valores esperados vêm do README e da execução de 28/10/2026. O porte é o cadastro ATUAL (RN-06):
se o OpenCNPJ mudar o porte de uma empresa, os totais por porte podem mudar, e não a limpeza.
"""
from decimal import Decimal

import pytest

pytestmark = [pytest.mark.banco, pytest.mark.rede]

# README da ingestão, seção 18 (valor pago a empresas do porte ME, sem estornados).
ME_POR_ELEMENTO = {
    "39": Decimal("13023044.13"), "30": Decimal("2665830.67"), "51": Decimal("6920121.87"),
    "52": Decimal("490062.45"), "32": Decimal("284931.90"), "35": Decimal("881880.06"), "40": Decimal("0"),
}
TOTAL_ME = Decimal("24265871.08")


def test_acarau_2025_confere_com_o_readme_e_os_kpis_fecham(banco):
    from datetime import date

    from sqlalchemy import text

    from app.database.consultas import FiltroDespesa
    from app.database.referencias import NATUREZAS
    from app.ingestion.ingestao import buscar_dados
    from app.kpis.kpis import calcular_kpis
    from app.limpeza.dependencias import executar_pipeline
    from app.utils.controle_ingestao import iniciar_controle
    from app.database.views import atualizar_agregados

    brutos = buscar_dados("004", "20250101", "20260930", ano_orcamento=2025, workers=4, workers_cnpj=4,
                          elementos_despesa=list(NATUREZAS))
    assert {k: len(v) for k, v in brutos.items()} == {
        "empenhos": 4791, "pagamentos": 8158, "estornos": 2, "orgaos": 14, "unidades_orcamentarias": 24,
        "empresas": 306, "pendencias": 0}

    iniciar_controle("004", 2025, 1, date(2025, 1, 1), date(2025, 1, 31), True)
    resultado = executar_pipeline(brutos, controle={"codigo_municipio": "004", "ano": 2025, "mes": 1, "status": "concluido"})
    assert resultado["gravado"] is not None, resultado["relatorio"]["bloqueios"]
    assert resultado["relatorio"]["descartes"] == {} and resultado["relatorio"]["quantidade_divergencias_estorno"] == 0
    atualizar_agregados()

    with banco.connect() as c:
        por_elemento = dict(c.execute(text(
            "SELECT elemento, sum(valor_pago) FROM vw_fato_despesa WHERE porte = 'ME' GROUP BY elemento")).all())
        total_view, total_controle = c.execute(text(
            "SELECT (SELECT sum(valor_pago) FROM vw_fato_despesa), (SELECT valor_pago_liquido FROM controle_ingestao)")).one()
        cnpjs_me, pagamentos_me = c.execute(text(
            "SELECT count(DISTINCT cnpj), count(*) FROM vw_fato_despesa WHERE porte = 'ME'")).one()

    assert {e: por_elemento.get(e, Decimal("0")) for e in ME_POR_ELEMENTO} == ME_POR_ELEMENTO
    assert sum(por_elemento.values()) == TOTAL_ME and cnpjs_me == 155 and pagamentos_me == 2086
    # KPI-18: diferença zero no total pago, e os KPIs principais fecham com o banco
    assert total_view == total_controle == resultado["relatorio"]["valor_pago_liquido"] == Decimal("135311529.44")
    assert resultado["relatorio"]["valor_estornado"] == Decimal("636256.74")

    kpis = {k["chave"]: k for k in calcular_kpis(FiltroDespesa(municipio="004", exercicio=2025))["kpis"]}
    assert kpis["cobertura_cadastral"]["valor"] == 100
    assert kpis["share_financeiro_mpe"]["denominador"] == float(total_view)
    assert kpis["share_financeiro_mpe"]["valor"] == pytest.approx(36.05, abs=0.5)
    assert kpis["share_fornecedores_mpe"]["denominador"] == 300
