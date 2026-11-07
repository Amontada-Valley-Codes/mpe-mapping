"""Gráficos do PNCP (sem banco: dados já no formato de licitacoes_pncp)."""
import pandas as pd
import pytest

from app.analise.analise_pncp import ANALISES_PNCP, preparar_licitacoes
from app.graficos.grafico_pncp import GRAFICOS_PNCP, GraficoIndisponivel, catalogo, construir

PREGAO = (6, "Pregão - Eletrônico")
DISPENSA = (8, "Dispensa de licitação")

COLUNAS_LICITACAO = [
    "numero_controle_pncp", "ano_compra", "sequencial_compra", "modalidade_id", "modalidade_nome",
    "situacao_id", "situacao_nome", "srp", "valor_estimado", "valor_homologado", "data_publicacao",
    "data_abertura_proposta", "data_encerramento_proposta", "data_atualizacao", "orgao_cnpj", "orgao_nome",
    "esfera", "poder", "unidade_codigo", "unidade_nome", "municipio_nome", "codigo_ibge", "uf", "link_processo",
]


def licitacao(numero, orgao_cnpj, orgao_nome, modalidade, valor_estimado, valor_homologado=None,
              publicacao="2026-03-10T10:00:00", abertura="2026-03-10T10:00:00", encerramento="2026-03-20T10:00:00"):
    return {
        "numero_controle_pncp": numero, "ano_compra": 2026, "sequencial_compra": 1,
        "modalidade_id": modalidade[0], "modalidade_nome": modalidade[1],
        "situacao_id": 1, "situacao_nome": "Divulgada no PNCP", "srp": False,
        "valor_estimado": valor_estimado, "valor_homologado": valor_homologado,
        "data_publicacao": publicacao, "data_abertura_proposta": abertura,
        "data_encerramento_proposta": encerramento, "data_atualizacao": publicacao,
        "orgao_cnpj": orgao_cnpj, "orgao_nome": orgao_nome, "esfera": "M", "poder": "E",
        "unidade_codigo": "01", "unidade_nome": None, "municipio_nome": "Amontada",
        "codigo_ibge": "2300754", "uf": "CE", "link_processo": None,
    }


def ler_de(dados):
    def ler(nome):
        return ANALISES_PNCP[nome](dados)
    return ler


@pytest.fixture
def dados_exemplo():
    return preparar_licitacoes(pd.DataFrame([
        licitacao("1", "11111111000191", "A", PREGAO, 100_000.0, valor_homologado=90_000.0),
        licitacao("2", "22222222000191", "B", DISPENSA, 50_000.0, publicacao="2026-06-01T10:00:00"),
    ]))


@pytest.fixture
def dados_vazios():
    return preparar_licitacoes(pd.DataFrame([], columns=COLUNAS_LICITACAO))


def test_catalogo_lista_todos_os_graficos_com_titulo_descricao_e_rota():
    itens = catalogo()
    assert len(itens) == len(GRAFICOS_PNCP) >= 5
    assert all(item["titulo"] and item["descricao"] and item["rota"] == f"/pncp/graficos/{item['nome']}" for item in itens)
    assert all(item["analises"] for item in itens)


@pytest.mark.parametrize("nome", list(GRAFICOS_PNCP))
def test_cada_grafico_constroi_uma_figura_valida_com_dados(nome, dados_exemplo):
    figura = construir(nome, ler_de(dados_exemplo), "subtítulo de teste")
    assert len(figura.data) >= 1
    assert "subtítulo de teste" in figura.layout.title.text


@pytest.mark.parametrize("nome", list(GRAFICOS_PNCP))
def test_cada_grafico_e_indisponivel_sem_dados(nome, dados_vazios):
    with pytest.raises(GraficoIndisponivel):
        construir(nome, ler_de(dados_vazios), "subtítulo de teste")


def test_analises_usadas_so_cita_analises_que_existem_de_verdade():
    for item in catalogo():
        assert set(item["analises"]) <= set(ANALISES_PNCP)
