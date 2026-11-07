"""Análises e KPIs novos do PNCP (sem banco: dados já no formato de licitacoes_pncp)."""
import pandas as pd
import pytest

from app.analise.analise_pncp import (
    analisar_concentracao_orgaos,
    analisar_recorrencia_modalidade_orgao,
    analisar_sazonalidade,
    preparar_licitacoes,
)
from app.kpis.kpis_pncp import qualidade_processo

PREGAO = (6, "Pregão - Eletrônico")
DISPENSA = (8, "Dispensa de licitação")


def licitacao(numero, orgao_cnpj, orgao_nome, modalidade=PREGAO, valor_estimado=100_000.0,
              valor_homologado=None, publicacao="2026-03-10T10:00:00",
              abertura="2026-03-10T10:00:00", encerramento="2026-03-20T10:00:00",
              atualizacao=None, situacao=(1, "Divulgada no PNCP")):
    return {
        "numero_controle_pncp": numero, "ano_compra": 2026, "sequencial_compra": 1,
        "modalidade_id": modalidade[0], "modalidade_nome": modalidade[1],
        "situacao_id": situacao[0], "situacao_nome": situacao[1], "srp": False,
        "valor_estimado": valor_estimado, "valor_homologado": valor_homologado,
        "data_publicacao": publicacao, "data_abertura_proposta": abertura,
        "data_encerramento_proposta": encerramento, "data_atualizacao": atualizacao or publicacao,
        "orgao_cnpj": orgao_cnpj, "orgao_nome": orgao_nome, "esfera": "M", "poder": "E",
        "unidade_codigo": "01", "unidade_nome": None, "municipio_nome": "Amontada",
        "codigo_ibge": "2300754", "uf": "CE", "link_processo": None,
    }


def preparadas(licitacoes):
    return preparar_licitacoes(pd.DataFrame(licitacoes))


def test_concentracao_orgaos_um_orgao_concentra_tudo_hhi_maximo():
    dados = preparadas([
        licitacao("1", "11111111000191", "PREFEITURA A", valor_estimado=100_000),
        licitacao("2", "11111111000191", "PREFEITURA A", valor_estimado=200_000),
    ])
    resultado = analisar_concentracao_orgaos(dados).set_index("grupo")
    assert resultado.loc["GERAL", "qtd_orgaos"] == 1
    assert resultado.loc["GERAL", "hhi"] == pytest.approx(10_000.0)


def test_concentracao_orgaos_dois_iguais_hhi_cinco_mil():
    dados = preparadas([
        licitacao("1", "11111111000191", "PREFEITURA A", valor_estimado=100_000),
        licitacao("2", "22222222000191", "PREFEITURA B", valor_estimado=100_000),
    ])
    geral = analisar_concentracao_orgaos(dados).set_index("grupo").loc["GERAL"]
    assert geral["qtd_orgaos"] == 2
    assert geral["hhi"] == pytest.approx(5_000.0)


def test_sazonalidade_todos_os_12_meses_aparecem_mesmo_sem_licitacao():
    dados = preparadas([licitacao("1", "11111111000191", "PREFEITURA A", publicacao="2026-03-10T10:00:00")])
    resultado = analisar_sazonalidade(dados).set_index("mes_publicacao")
    assert list(resultado.index) == list(range(1, 13))
    assert resultado.loc[3, "quantidade_licitacoes"] == 1
    assert resultado.loc[1, "quantidade_licitacoes"] == 0
    assert resultado.loc[3, "indice_sazonalidade"] == pytest.approx(1200.0)  # 100% concentrado em 1 de 12 meses


def test_recorrencia_modalidade_orgao_ignora_orgao_abaixo_do_minimo():
    dados = preparadas([
        licitacao("1", "11111111000191", "PREFEITURA A", modalidade=PREGAO),
        licitacao("2", "11111111000191", "PREFEITURA A", modalidade=PREGAO),
    ])
    assert analisar_recorrencia_modalidade_orgao(dados, minimo_licitacoes=3).empty


def test_recorrencia_modalidade_orgao_aponta_a_modalidade_mais_usada():
    dados = preparadas([
        licitacao("1", "11111111000191", "PREFEITURA A", modalidade=DISPENSA),
        licitacao("2", "11111111000191", "PREFEITURA A", modalidade=DISPENSA),
        licitacao("3", "11111111000191", "PREFEITURA A", modalidade=PREGAO),
    ])
    linha = analisar_recorrencia_modalidade_orgao(dados, minimo_licitacoes=3).iloc[0]
    assert linha["modalidade_nome"] == "Dispensa de licitação"
    assert linha["quantidade_modalidade_principal"] == 2
    assert linha["total_licitacoes_orgao"] == 3
    assert linha["percentual_no_orgao"] == pytest.approx(66.67, abs=0.01)


def test_qualidade_processo_sinaliza_prazo_encerrado_sem_homologacao():
    dados = preparadas([
        licitacao("1", "11111111000191", "A", encerramento="2000-01-01T10:00:00"),  # prazo no passado, sem homologação
        licitacao("2", "11111111000191", "A", encerramento="2099-01-01T10:00:00"),  # prazo no futuro
    ])
    resultado = qualidade_processo(dados)
    assert resultado["percentual_sem_homologacao_apos_prazo"] == pytest.approx(100.0)


def test_qualidade_processo_mede_tempo_ate_homologacao():
    dados = preparadas([
        licitacao("1", "11111111000191", "A", valor_homologado=90_000,
                  publicacao="2026-01-01T00:00:00", atualizacao="2026-01-11T00:00:00"),
    ])
    resultado = qualidade_processo(dados)
    assert resultado["tempo_medio_publicacao_homologacao_dias"] == pytest.approx(10.0)
