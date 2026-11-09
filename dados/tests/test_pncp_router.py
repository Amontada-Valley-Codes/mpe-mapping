"""Rotas /pncp/* sobre o banco real: análises novas, KPIs de qualidade e gráficos."""
import pytest

pytestmark = pytest.mark.banco


def licitacao(numero, orgao_cnpj, orgao_nome, modalidade_id, modalidade_nome, valor_estimado,
              valor_homologado=None, publicacao="2026-03-10T10:00:00", abertura="2026-03-10T10:00:00",
              encerramento="2026-03-20T10:00:00"):
    return {
        "numero_controle_pncp": numero, "ano_compra": 2026, "sequencial_compra": 1,
        "numero_compra": None, "processo": None, "objeto": "Objeto de teste", "informacao_complementar": None,
        "modalidade_id": modalidade_id, "modalidade_nome": modalidade_nome, "modo_disputa": None,
        "amparo_legal": None, "srp": False, "situacao_id": 1, "situacao_nome": "Divulgada no PNCP",
        "valor_estimado": valor_estimado, "valor_homologado": valor_homologado,
        "data_publicacao": publicacao, "data_abertura_proposta": abertura, "data_encerramento_proposta": encerramento,
        "data_atualizacao": publicacao, "orgao_cnpj": orgao_cnpj, "orgao_nome": orgao_nome, "esfera": "M", "poder": "E",
        "unidade_codigo": "01", "unidade_nome": "Unidade teste", "municipio_nome": "Amontada",
        "codigo_ibge": "2300754", "uf": "CE", "link_processo": None,
    }


@pytest.fixture(scope="module")
def base_pncp(banco_migrado):
    from sqlalchemy import text

    from app.database.db import engine
    from app.database.loader import salvar_licitacoes_pncp

    with engine.begin() as conexao:
        conexao.execute(text("TRUNCATE licitacoes_pncp RESTART IDENTITY CASCADE"))

    salvar_licitacoes_pncp([
        licitacao("1", "11111111000191", "PREFEITURA A", 6, "Pregão - Eletrônico", 100_000.0, valor_homologado=90_000.0),
        licitacao("2", "11111111000191", "PREFEITURA A", 6, "Pregão - Eletrônico", 60_000.0),
        licitacao("3", "11111111000191", "PREFEITURA A", 6, "Pregão - Eletrônico", 40_000.0),
        licitacao("4", "22222222000191", "PREFEITURA B", 8, "Dispensa de licitação", 50_000.0,
                  publicacao="2026-06-01T10:00:00"),
    ])


@pytest.fixture(scope="module")
def cliente(base_pncp):
    from fastapi.testclient import TestClient

    from app.main import app

    return TestClient(app)


def test_analises_novas_respondem_pela_rota_dinamica(cliente):
    for nome in ("concentracao-orgaos", "sazonalidade", "recorrencia-modalidade-orgao", "prazo-modalidade"):
        resposta = cliente.get(f"/pncp/analise/{nome}")
        assert resposta.status_code == 200, resposta.text
        assert resposta.json()  # não vazio


def test_kpis_pncp_trazem_os_indicadores_de_qualidade(cliente):
    kpis = cliente.get("/pncp/kpis").json()
    assert "percentual_sem_homologacao_apos_prazo" in kpis
    assert "tempo_medio_publicacao_homologacao_dias" in kpis


def test_catalogo_de_graficos_pncp(cliente):
    catalogo = cliente.get("/pncp/graficos").json()
    assert len(catalogo) >= 5
    assert all(g["rota"] == f"/pncp/graficos/{g['nome']}" for g in catalogo)


@pytest.mark.parametrize("nome", [
    "valor-por-modalidade", "valor-por-mes", "economia-por-faixa-valor",
    "prazo-proposta-por-modalidade", "sazonalidade-mensal",
])
def test_cada_grafico_pncp_responde_200_com_figura_do_plotly(cliente, nome):
    resposta = cliente.get(f"/pncp/graficos/{nome}")
    assert resposta.status_code == 200, resposta.text
    corpo = resposta.json()
    assert "data" in corpo and "layout" in corpo


def test_grafico_pncp_inexistente_e_404(cliente):
    assert cliente.get("/pncp/graficos/nao-existe").status_code == 404


def test_grafico_pncp_sem_dados_no_recorte_e_404(cliente):
    resposta = cliente.get("/pncp/graficos/valor-por-modalidade", params={"codigo_ibge": "9999999"})
    assert resposta.status_code == 404
