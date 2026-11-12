"""Testes da gravação do PNCP (database/loader.py): upsert e detecção de divergência."""
from datetime import datetime, timezone
from decimal import Decimal

import pytest

from app.database.loader import _diferencas_monitoradas, salvar_licitacoes_pncp


def test_diferencas_monitoradas_so_lista_os_campos_que_mudaram():
    anterior = {"valor_estimado": "100.00", "valor_homologado": None, "situacao_id": 1, "situacao_nome": "Divulgada"}
    nova = {"valor_estimado": "100.00", "valor_homologado": "95.00", "situacao_id": 2, "situacao_nome": "Homologada"}
    campos = ("valor_estimado", "valor_homologado", "situacao_id", "situacao_nome")

    diferencas = _diferencas_monitoradas(anterior, nova, campos)

    assert set(diferencas) == {"valor_homologado", "situacao_id", "situacao_nome"}
    assert diferencas["valor_homologado"] == {"antes": None, "depois": "95.00"}


def test_diferencas_monitoradas_vazio_quando_nada_muda():
    registro = {"valor_estimado": "100.00", "valor_homologado": "95.00", "situacao_id": 2, "situacao_nome": "Homologada"}
    assert _diferencas_monitoradas(registro, dict(registro), tuple(registro)) == {}


def licitacao_exemplo(**sobrescritas):
    base = {
        "numero_controle_pncp": "41923828000107-1-000002/2026",
        "ano_compra": 2026, "sequencial_compra": 2, "numero_compra": "1/2026",
        "processo": None, "objeto": "Aquisição de veículos", "informacao_complementar": None,
        "modalidade_id": 6, "modalidade_nome": "Pregão - Eletrônico", "modo_disputa": None,
        "amparo_legal": None, "srp": False, "situacao_id": 1, "situacao_nome": "Divulgada no PNCP",
        "valor_estimado": Decimal("2142100.02"), "valor_homologado": None,
        "data_publicacao": datetime(2026, 1, 12, 15, 15, 39, tzinfo=timezone.utc),
        "data_abertura_proposta": None, "data_encerramento_proposta": None, "data_atualizacao": None,
        "orgao_cnpj": "41923828000107", "orgao_nome": "SECRETARIA DE EDUCACAO", "esfera": "M", "poder": "E",
        "unidade_codigo": "1601", "unidade_nome": "SECRETARIA DE EDUCAÇÃO", "municipio_nome": "Amontada",
        "codigo_ibge": "2300754", "uf": "CE", "link_processo": None,
    }
    return {**base, **sobrescritas}


@pytest.mark.banco
def test_salvar_licitacoes_pncp_detecta_atualizacao_de_valor_e_situacao(banco):
    primeira = salvar_licitacoes_pncp([licitacao_exemplo()])
    assert primeira == {"gravadas": 1, "atualizadas": 0, "amostra_atualizacoes": []}

    segunda = salvar_licitacoes_pncp([licitacao_exemplo(
        situacao_id=2, situacao_nome="Homologada", valor_homologado=Decimal("1980000.00"),
    )])
    assert segunda["gravadas"] == 1
    assert segunda["atualizadas"] == 1
    diferencas = segunda["amostra_atualizacoes"][0]["diferencas"]
    assert diferencas["situacao_nome"] == {"antes": "Divulgada no PNCP", "depois": "Homologada"}
    assert diferencas["valor_homologado"]["depois"] == Decimal("1980000.00")


@pytest.mark.banco
def test_salvar_licitacoes_pncp_sem_mudanca_nao_conta_como_atualizada(banco):
    salvar_licitacoes_pncp([licitacao_exemplo()])
    repetida = salvar_licitacoes_pncp([licitacao_exemplo()])
    assert repetida == {"gravadas": 1, "atualizadas": 0, "amostra_atualizacoes": []}
