"""registrar_falha: por padrão levanta RuntimeError se o controle não existe mais;
com ignorar_se_ausente=True (usado só pela ingestão automática em reinício), tolera."""
from datetime import date

import pytest

from app.utils.controle_ingestao import iniciar_controle, obter_status, registrar_falha

pytestmark = pytest.mark.banco


def test_registrar_falha_marca_o_controle_existente(banco):
    iniciar_controle("004", 2025, 1, date(2025, 1, 1), date(2025, 1, 31))
    registrar_falha("004", 2025, 1, "erro qualquer")
    assert obter_status("004", 2025, 1) == "falhou"


def test_registrar_falha_levanta_runtime_error_quando_o_controle_nao_existe(banco):
    with pytest.raises(RuntimeError, match="Controle inexistente"):
        registrar_falha("004", 2025, 1, "erro qualquer")


def test_registrar_falha_tolera_controle_ausente_quando_pedido(banco, caplog):
    with caplog.at_level("WARNING"):
        registrar_falha("004", 2025, 1, "erro qualquer", ignorar_se_ausente=True)
    assert obter_status("004", 2025, 1) is None
    assert "Controle inexistente" in caplog.text
