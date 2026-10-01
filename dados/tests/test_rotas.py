import sys
from pathlib import Path

from fastapi.testclient import TestClient


sys.path.append(str(Path(__file__).resolve().parents[1]))

from main import app
from services import kpis_service
from services import graficos_service


client = TestClient(
    app,
    raise_server_exceptions=False,
)


# ============================================================
# TESTES DA ROTA /analise
# ============================================================

def test_analise_com_dados():
    response = client.get(
        "/analise",
        params={
            "municipio_codigo": "010",
            "ano": 2026,
        },
    )

    assert response.status_code == 200

    dados = response.json()

    assert dados["municipio_codigo"] == "010"
    assert dados["ano"] == 2026

    assert "valor_total" in dados
    assert "valor_mpe" in dados
    assert "valor_me" in dados
    assert "valor_epp" in dados
    assert "valor_outros" in dados

    assert "percentual_valor_mpe" in dados
    assert "percentual_valor_me" in dados
    assert "percentual_valor_epp" in dados
    assert "percentual_valor_demais" in dados


def test_analise_sem_dados():
    response = client.get(
        "/analise",
        params={
            "municipio_codigo": "010",
            "ano": 2025,
        },
    )

    assert response.status_code == 404

    dados = response.json()

    assert "Não existem dados para o município e ano informados." in dados["detail"]


def test_analise_municipio_inexistente():
    response = client.get(
        "/analise",
        params={
            "municipio_codigo": "999999",
            "ano": 2026,
        },
    )

    assert response.status_code == 404

    dados = response.json()

    assert dados["detail"] == "Município não encontrado."


def test_analise_ano_invalido():
    response = client.get(
        "/analise",
        params={
            "municipio_codigo": "010",
            "ano": 1999,
        },
    )

    assert response.status_code == 422


# ============================================================
# TESTES DA ROTA /kpis
# ============================================================

def test_kpis_com_dados():
    response = client.get(
        "/kpis",
        params={
            "municipio_codigo": "010",
            "ano": 2026,
        },
    )

    assert response.status_code == 200

    dados = response.json()

    assert dados["municipio_codigo"] == "010"
    assert dados["ano"] == 2026

    assert "valor_total_empenhado" in dados
    assert "participacao_mpe" in dados
    assert "participacao_me" in dados
    assert "participacao_epp" in dados
    assert "participacao_outros" in dados


def test_kpis_sem_dados():
    response = client.get(
        "/kpis",
        params={
            "municipio_codigo": "010",
            "ano": 2025,
        },
    )

    assert response.status_code == 404

    dados = response.json()

    assert "Não existem dados para o município 010 no ano 2025." in dados["detail"]


def test_kpis_municipio_inexistente():
    response = client.get(
        "/kpis",
        params={
            "municipio_codigo": "999999",
            "ano": 2026,
        },
    )

    assert response.status_code == 404

    dados = response.json()

    assert dados["detail"] == "Município não encontrado."


def test_kpis_ano_invalido():
    response = client.get(
        "/kpis",
        params={
            "municipio_codigo": "010",
            "ano": 1999,
        },
    )

    assert response.status_code == 422


def test_kpis_erro_banco(monkeypatch):
    def banco_com_erro():
        raise Exception("Falha no banco")

    monkeypatch.setattr(
        kpis_service,
        "get_itens_com_empresa",
        banco_com_erro,
    )

    response = client.get(
        "/kpis",
        params={
            "municipio_codigo": "010",
            "ano": 2026,
        },
    )

    assert response.status_code == 500

    dados = response.json()

    assert dados["detail"] == "Erro ao consultar o banco de dados."


# ============================================================
# TESTES DA ROTA /graficos/porte
# ============================================================

def test_grafico_porte_com_dados():
    response = client.get(
        "/graficos/porte",
        params={
            "municipio_codigo": "010",
            "ano": 2026,
        },
    )

    assert response.status_code == 200

    dados = response.json()

    assert dados["municipio_codigo"] == "010"
    assert dados["ano"] == 2026
    assert "dados" in dados
    assert len(dados["dados"]) > 0


def test_grafico_porte_municipio_inexistente():
    response = client.get(
        "/graficos/porte",
        params={
            "municipio_codigo": "999999",
            "ano": 2026,
        },
    )

    assert response.status_code == 404

    dados = response.json()

    assert dados["detail"] == "Município não encontrado."


def test_grafico_porte_sem_dados():
    response = client.get(
        "/graficos/porte",
        params={
            "municipio_codigo": "010",
            "ano": 2025,
        },
    )

    assert response.status_code == 404

    dados = response.json()

    assert dados["detail"] == (
        "Não existem dados para o município e ano informados."
    )


def test_grafico_porte_erro_banco(monkeypatch):
    def banco_com_erro():
        raise Exception("Falha no banco")

    monkeypatch.setattr(
        graficos_service,
        "get_itens_com_empresa",
        banco_com_erro,
    )

    response = client.get(
        "/graficos/porte",
        params={
            "municipio_codigo": "010",
            "ano": 2026,
        },
    )

    assert response.status_code == 500

    dados = response.json()

    assert dados["detail"] == "Erro ao consultar o banco de dados."


# ============================================================
# TESTES DA ROTA /graficos/origem
# ============================================================

def test_grafico_origem_com_dados():
    response = client.get(
        "/graficos/origem",
        params={
            "municipio_codigo": "010",
            "ano": 2026,
        },
    )

    assert response.status_code == 200

    dados = response.json()

    assert dados["municipio_codigo"] == "010"
    assert dados["ano"] == 2026
    assert "dados" in dados
    assert len(dados["dados"]) > 0


def test_grafico_origem_municipio_inexistente():
    response = client.get(
        "/graficos/origem",
        params={
            "municipio_codigo": "999999",
            "ano": 2026,
        },
    )

    assert response.status_code == 404

    dados = response.json()

    assert dados["detail"] == "Município não encontrado."


def test_grafico_origem_sem_dados():
    response = client.get(
        "/graficos/origem",
        params={
            "municipio_codigo": "010",
            "ano": 2025,
        },
    )

    assert response.status_code == 404

    dados = response.json()

    assert dados["detail"] == (
        "Não existem dados para o município e ano informados."
    )


# ============================================================
# TESTES DA ROTA /graficos/natureza-despesa
# ============================================================

def test_grafico_natureza_despesa_com_dados():
    response = client.get(
        "/graficos/natureza-despesa",
        params={
            "municipio_codigo": "010",
            "ano": 2026,
        },
    )

    assert response.status_code == 200

    dados = response.json()

    assert dados["municipio_codigo"] == "010"
    assert dados["ano"] == 2026
    assert "dados" in dados
    assert len(dados["dados"]) > 0


def test_grafico_natureza_despesa_municipio_inexistente():
    response = client.get(
        "/graficos/natureza-despesa",
        params={
            "municipio_codigo": "999999",
            "ano": 2026,
        },
    )

    assert response.status_code == 404

    dados = response.json()

    assert dados["detail"] == "Município não encontrado."


def test_grafico_natureza_despesa_sem_dados():
    response = client.get(
        "/graficos/natureza-despesa",
        params={
            "municipio_codigo": "010",
            "ano": 2025,
        },
    )

    assert response.status_code == 404

    dados = response.json()

    assert dados["detail"] == (
        "Não existem dados para o município e ano informados."
    )


def test_grafico_natureza_despesa_erro_banco(monkeypatch):
    def banco_com_erro():
        raise Exception("Falha no banco")

    monkeypatch.setattr(
        graficos_service,
        "get_dotacoes",
        banco_com_erro,
    )

    response = client.get(
        "/graficos/natureza-despesa",
        params={
            "municipio_codigo": "010",
            "ano": 2026,
        },
    )

    assert response.status_code == 500

    dados = response.json()

    assert dados["detail"] == "Erro ao consultar o banco de dados."