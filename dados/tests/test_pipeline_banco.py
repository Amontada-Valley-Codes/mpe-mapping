"""Pipeline completo (limpeza + banco) e fluxo de ingestão, com a ingestão simulada pela fixture."""
from copy import deepcopy
from decimal import Decimal

import pytest
from conftest import PENDENTE, TOTAL_LIQUIDO, carregar_exemplo, dados_brutos_exemplo
from sqlalchemy import text

pytestmark = pytest.mark.banco


def escalar(engine, sql):
    with engine.connect() as c:
        return c.execute(text(sql)).scalar_one()


def test_pipeline_grava_o_mes_ponta_a_ponta_e_a_view_fecha_com_o_relatorio(banco):
    resultado = carregar_exemplo()

    assert resultado["status"] == "concluido"
    assert resultado["gravado"] == {
        "empresas": 6, "orgaos": 3, "unidades_orcamentarias": 3, "empenhos": 8,
        "pagamentos": 11, "estornos": 1, "pendencias_cadastrais": 1,
    }
    assert set(resultado) == {"status", "relatorio", "gravado"}       # só o relatório e as contagens
    controle = escalar(banco, "SELECT valor_pago_liquido FROM controle_ingestao WHERE codigo_municipio = '004'")
    assert controle == Decimal(TOTAL_LIQUIDO)
    # BD-09/BD-15: soma da view = valor líquido do controle = valor do relatório da limpeza
    assert escalar(banco, "SELECT sum(valor_pago) FROM vw_fato_despesa") == controle
    assert escalar(banco, "SELECT sum(valor_pago) FROM mv_despesa_mensal") == controle
    assert escalar(banco, "SELECT sum(valor_pago) FROM mv_fornecedor_ano") == controle
    relatorio = escalar(banco, "SELECT relatorio FROM relatorios_limpeza WHERE aprovado")
    assert Decimal(relatorio["valor_pago_liquido"]) == controle
    assert escalar(banco, "SELECT quantidade_divergencias_estorno FROM relatorios_limpeza") == 0
    # pagamento estornado fica na tabela (rastro) e fora da view
    assert escalar(banco, "SELECT count(*) FROM pagamentos WHERE estornado") == 1
    assert escalar(banco, "SELECT count(*) FROM vw_fato_despesa") == 10
    # o credor sem cadastro vira pendência e aparece como NÃO INFORMADO
    assert escalar(banco, f"SELECT status_consulta FROM pendencias_cadastrais WHERE cnpj = '{PENDENTE}'") == "timeout"


def test_rodar_o_mesmo_mes_duas_vezes_deixa_o_banco_igual(banco):
    carregar_exemplo()
    antes = [escalar(banco, f"SELECT count(*) FROM {t}") for t in ("empenhos", "pagamentos", "estornos", "empresas")]
    total = escalar(banco, "SELECT sum(valor_pago) FROM vw_fato_despesa")
    carregar_exemplo()
    depois = [escalar(banco, f"SELECT count(*) FROM {t}") for t in ("empenhos", "pagamentos", "estornos", "empresas")]
    assert antes == depois == [8, 11, 1, 6]
    assert escalar(banco, "SELECT sum(valor_pago) FROM vw_fato_despesa") == total
    assert escalar(banco, "SELECT tentativas FROM controle_ingestao") == 2


def test_reprocessar_remove_o_que_sumiu_da_coleta_e_mantem_empenhos_referenciados(banco):
    carregar_exemplo()
    novo = dados_brutos_exemplo()
    novo["pagamentos"] = [p for p in novo["pagamentos"] if p["numero_nota_pagamento"] != "11"]   # R$ 400 sumiram
    carregar_exemplo(novo)
    assert escalar(banco, "SELECT sum(valor_pago) FROM vw_fato_despesa") == Decimal(TOTAL_LIQUIDO) - Decimal("400.00")
    assert escalar(banco, "SELECT count(*) FROM pagamentos") == 10
    assert escalar(banco, "SELECT count(*) FROM empenhos") == 8
    # BD-17: nenhum pagamento sem empenho depois do reprocessamento
    assert escalar(banco, "SELECT count(*) FROM pagamentos p LEFT JOIN empenhos e USING (id_empenho) WHERE e.id_empenho IS NULL") == 0


def test_mes_reprovado_nao_grava_dados_so_o_relatorio(banco):
    brutos = dados_brutos_exemplo()
    orfao = deepcopy(brutos["pagamentos"][0]) | {"numero_empenho": "9999", "numero_nota_pagamento": "77"}
    brutos["pagamentos"].append(orfao)
    resultado = carregar_exemplo(brutos)

    assert resultado["gravado"] is None and resultado["relatorio"]["pronto_para_persistencia"] is False
    for tabela in ("empresas", "empenhos", "pagamentos", "estornos", "orgaos"):
        assert escalar(banco, f"SELECT count(*) FROM {tabela}") == 0
    assert escalar(banco, "SELECT count(*) FROM relatorios_limpeza WHERE NOT aprovado") == 1
    assert escalar(banco, "SELECT quantidade_pagamentos_orfaos FROM relatorios_limpeza") == 1
    assert escalar(banco, "SELECT status FROM controle_ingestao") == "em_andamento"


def test_falha_no_banco_desfaz_o_mes_inteiro(banco, monkeypatch):
    from app.database import loader

    chamadas = []
    original = loader.salvar_em_lotes

    def com_falha(db, model, dados, chave, tamanho_lote=loader.TAMANHO_LOTE):
        chamadas.append(model.__name__)
        if model.__name__ == "Estorno":
            raise RuntimeError("falha simulada")
        return original(db, model, dados, chave, tamanho_lote)

    monkeypatch.setattr(loader, "salvar_em_lotes", com_falha)
    with pytest.raises(RuntimeError, match="falha simulada"):
        carregar_exemplo()
    assert "Pagamento" in chamadas
    for tabela in ("empresas", "empenhos", "pagamentos", "estornos", "relatorios_limpeza"):
        assert escalar(banco, f"SELECT count(*) FROM {tabela}") == 0


# ---------------------------------------------------------------- fluxo de ingestão (LIM-13)

def _fluxo(monkeypatch, brutos=None, **parametros):
    from app.service import fluxo_ingestao as fluxo

    chamadas = []

    def falso_buscar_dados(municipio, inicio, fim, **kwargs):
        chamadas.append({"municipio": municipio, "inicio": inicio, "fim": fim, **kwargs})
        return deepcopy(brutos or dados_brutos_exemplo())

    monkeypatch.setattr(fluxo, "buscar_dados", falso_buscar_dados)
    resultado = fluxo.fluxo_ingestao(
        municipios=["004"], data_inicial="20250101", data_final="20250131", pausa_segundos=0, **parametros)
    return resultado, chamadas


def test_fluxo_processa_um_mes_ponta_a_ponta_e_atualiza_agregados_e_cache(banco, monkeypatch):
    from app.database.referencias import NATUREZAS
    from app.utils.cache import cache_api

    cache_api.obter("antigo", lambda: 1)
    resultado, chamadas = _fluxo(monkeypatch)

    assert resultado["status"] == "sucesso" and resultado["etapas_concluidas"] == 1 and resultado["total_falhas"] == 0
    assert resultado["registros_processados"] == {"empresas": 6, "empenhos": 8, "pagamentos": 11, "estornos": 1}
    # a ingestão recebe as 7 naturezas e o ano do orçamento
    assert chamadas[0]["elementos_despesa"] == list(NATUREZAS) and chamadas[0]["ano_orcamento"] == 2025
    assert escalar(banco, "SELECT status FROM controle_ingestao") == "concluido"
    assert escalar(banco, "SELECT sum(valor_pago) FROM mv_despesa_mensal") == Decimal(TOTAL_LIQUIDO)   # REFRESH dos agregados
    assert cache_api.limpar() == 0                                                                    # cache da API já limpo


def test_fluxo_ignora_mes_concluido_e_reprocessa_com_forcar(banco, monkeypatch):
    _fluxo(monkeypatch)
    segundo, chamadas = _fluxo(monkeypatch)
    assert segundo["etapas_ignoradas"] == 1 and chamadas == []
    terceiro, chamadas = _fluxo(monkeypatch, forcar_reprocessamento=True)
    assert terceiro["etapas_concluidas"] == 1 and len(chamadas) == 1
    assert escalar(banco, "SELECT count(*) FROM pagamentos") == 11


def test_fluxo_marca_falha_quando_a_validacao_reprova(banco, monkeypatch):
    brutos = dados_brutos_exemplo()
    brutos["pagamentos"].append(brutos["pagamentos"][0] | {"numero_empenho": "9999", "numero_nota_pagamento": "77"})
    resultado, _ = _fluxo(monkeypatch, brutos)

    assert resultado["status"] == "erro" and resultado["total_falhas"] == 1
    assert "pagamentos sem empenho" in resultado["falhas"][0]["erro"]
    assert escalar(banco, "SELECT status FROM controle_ingestao") == "falhou"
    assert escalar(banco, "SELECT count(*) FROM pagamentos") == 0


def test_fluxo_so_tolera_controle_apagado_quando_recebe_sinal_de_parada_ligado(banco, monkeypatch):
    """Sem sinal_parada (rotas manuais): RuntimeError sobe e some o controle apagado fica
    só no log. Com sinal_parada ligado (ingestão automática em reinício): tolera."""
    import threading

    from app.service import fluxo_ingestao as fluxo

    brutos = dados_brutos_exemplo()
    brutos["pagamentos"].append(brutos["pagamentos"][0] | {"numero_empenho": "9999", "numero_nota_pagamento": "77"})

    original = fluxo.registrar_falha
    chamadas = []

    def espia(*args, **kwargs):
        chamadas.append(kwargs.get("ignorar_se_ausente", False))
        return original(*args, **kwargs)

    monkeypatch.setattr(fluxo, "registrar_falha", espia)

    _fluxo(monkeypatch, brutos)
    assert chamadas == [False]

    chamadas.clear()
    sinal_ligado = threading.Event()
    sinal_ligado.set()
    _fluxo(monkeypatch, brutos, sinal_parada=sinal_ligado)
    assert chamadas == [True]


def test_fluxo_mes_sem_dados_e_parcial_quando_o_periodo_nao_e_o_mes_todo(banco, monkeypatch):
    vazio = {c: [] for c in ("empenhos", "pagamentos", "estornos", "orgaos", "unidades_orcamentarias", "empresas", "pendencias")}
    resultado, _ = _fluxo(monkeypatch, vazio)
    assert resultado["etapas_sem_dados"] == 1 and escalar(banco, "SELECT status FROM controle_ingestao") == "sem_dados"
    from app.service import fluxo_ingestao as fluxo

    parcial = fluxo.fluxo_ingestao(municipios=["004"], data_inicial="20250201", data_final="20250215", pausa_segundos=0)
    assert parcial["etapas_parciais"] == 1
