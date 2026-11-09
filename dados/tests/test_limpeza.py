"""Limpeza da nova ingestão: chaves, valores, estornos, empresas e relatório. Não precisa de banco."""
from copy import deepcopy
from datetime import date
from decimal import Decimal

import pytest
from conftest import DEMAIS_SP, ME_LOCAL, MEI_CE, PENDENTE, TOTAL_LIQUIDO, dados_brutos_exemplo

from app.limpeza.dependencias import limpar, validar_entrada
from app.limpeza.limpar_despesas import (
    chave_empenho,
    chave_pagamento,
    conciliar_estornos,
    gerar_id,
    limpar_empenhos,
    limpar_pagamentos,
    normalizar_valor,
)
from app.limpeza.limpar_empresas import (
    classificar_mpe,
    codigo_ibge_ce,
    limpar_empresa,
    limpar_empresas,
    padronizar_porte,
    padronizar_sim_nao,
)


def empenho_bruto(**mudancas):
    base = dados_brutos_exemplo()["empenhos"][0]
    return {**base, **mudancas}


def pagamento_bruto(**mudancas):
    base = dados_brutos_exemplo()["pagamentos"][0]
    return {**base, **mudancas}


# ---------------------------------------------------------------- chaves e IDs (LIM-03)

def test_mesmo_documento_gera_sempre_o_mesmo_id():
    a, b = empenho_bruto(), deepcopy(empenho_bruto())
    assert gerar_id(chave_empenho(a)) == gerar_id(chave_empenho(b))
    assert len(gerar_id(chave_empenho(a))) == 40


def test_chave_normaliza_data_exercicio_e_espacos():
    # data ISO com hora, exercício do SIM (202500) e unidade com espaços resultam na mesma chave
    a = chave_empenho(empenho_bruto())
    b = chave_empenho(empenho_bruto(data_emissao_empenho="2025-01-05", exercicio_orcamento=2025,
                                    codigo_unidade_orcamentaria="01"))
    assert a == b == ("004", "2025", "02", "01", "2025-01-05", "0001")


@pytest.mark.parametrize("campo", ["codigo_orgao", "numero_empenho", "data_emissao_empenho", "codigo_unidade_orcamentaria"])
def test_chave_incompleta_gera_erro(campo):
    with pytest.raises(ValueError, match="incompleta"):
        chave_empenho(empenho_bruto(**{campo: "  "}))


def test_chave_do_pagamento_tem_8_campos_e_a_do_estorno_usa_os_nomes_alternativos():
    pagamento = pagamento_bruto()
    estorno = dados_brutos_exemplo()["estornos"][0]
    assert len(chave_pagamento(pagamento)) == 8
    assert chave_pagamento(estorno, estorno=True)[6:] == ("001", "15")
    with pytest.raises(ValueError):
        chave_pagamento(pagamento_bruto(numero_sub_empenho=""))


# ---------------------------------------------------------------- valores (RN-01)

@pytest.mark.parametrize("bruto, esperado", [(598.59, "598.59"), (1000, "1000.00"), ("8125.63", "8125.63"), (0, "0.00")])
def test_valor_vira_decimal_sem_passar_por_float(bruto, esperado):
    valor = normalizar_valor(bruto)
    assert isinstance(valor, Decimal) and valor == Decimal(esperado)


@pytest.mark.parametrize("bruto, motivo", [
    (None, "ausente"), (True, "ausente"), ("abc", "não numérico"), (-1.5, "negativo"),
    (float("nan"), "não finito"), (float("inf"), "não finito"), (10.005, "fração de centavo"),
])
def test_valor_invalido_e_rejeitado_com_motivo(bruto, motivo):
    with pytest.raises(ValueError, match=motivo):
        normalizar_valor(bruto)


def test_limpeza_nao_deixa_float_nos_valores():
    limpos, _ = limpar(dados_brutos_exemplo())
    assert all(isinstance(e["valor_empenhado"], Decimal) for e in limpos["empenhos"])
    assert all(isinstance(p["valor_pago"], Decimal) for p in limpos["pagamentos"])


# ---------------------------------------------------------------- empenhos (LIM-04)

def test_elemento_vem_da_natureza_e_fora_das_7_e_mantido_como_outra():
    limpos, relatorio = limpar(dados_brutos_exemplo())
    por_numero = {e["numero_empenho"]: e for e in limpos["empenhos"]}
    assert por_numero["0001"]["elemento"] == "30" and por_numero["0001"]["codigo_natureza"] == "33903000"
    assert por_numero["0004"]["elemento"] == "36"            # a view o chama de OUTRA
    assert relatorio["empenhos_fora_das_7_naturezas"] == 1
    assert "OUTRA" in relatorio["por_natureza"] or relatorio["por_natureza"]["30"]["pagamentos"] > 0


def test_natureza_invalida_vai_para_descarte_com_motivo():
    limpos, descartes, _, ids = limpar_empenhos([empenho_bruto(codigo_elemento_despesa="3390")])
    assert limpos == [] and descartes[0]["motivo"] == "natureza_invalida" and len(ids) == 1


def test_cnpj_e_valor_invalidos_vao_para_descarte():
    _, descartes, _, _ = limpar_empenhos([
        empenho_bruto(numero_documento_negociante="123"), empenho_bruto(numero_empenho="9", valor_empenhado=-5)])
    assert {d["motivo"] for d in descartes} == {"cnpj_invalido", "valor_empenhado: valor negativo"}


def test_empenho_duplicado_com_mesmo_conteudo_conta_uma_vez_e_conflitante_e_reportado():
    # a mesma chave vista em dois meses de referência: guarda a menor referência
    limpos, _, conflitos, _ = limpar_empenhos([empenho_bruto(), empenho_bruto(data_referencia_doc=202502)])
    assert len(limpos) == 1 and conflitos == [] and limpos[0]["data_referencia_doc"] == "202501"
    _, _, conflitos, _ = limpar_empenhos([empenho_bruto(), empenho_bruto(valor_empenhado=1.00)])
    assert conflitos[0]["campos"] == ["valor_empenhado"]


# ---------------------------------------------------------------- pagamentos (LIM-05)

def _empenhos_limpos():
    empenhos, _, _, ids = limpar_empenhos(dados_brutos_exemplo()["empenhos"])
    return empenhos, ids


def test_pagamento_sem_empenho_e_orfao_e_nao_entra_na_saida():
    empenhos, ids = _empenhos_limpos()
    limpos, _, _, orfaos = limpar_pagamentos([pagamento_bruto(numero_empenho="9999")], empenhos, ids)
    assert limpos == [] and orfaos[0]["motivo"] == "pagamento_sem_empenho"


def test_pagamento_de_empenho_descartado_nao_e_orfao():
    empenhos, descartes, _, ids = limpar_empenhos([empenho_bruto(codigo_elemento_despesa="x")])
    _, descartes_pagamento, _, orfaos = limpar_pagamentos([pagamento_bruto()], empenhos, ids)
    assert orfaos == [] and descartes_pagamento[0]["motivo"] == "empenho_descartado"


@pytest.mark.parametrize("campos, motivo", [
    ({"valor_nota_pagamento": -1}, "valor_nota_pagamento: valor negativo"),
    ({"valor_nota_pagamento": 10.005}, "valor_nota_pagamento: valor com fração de centavo"),
    ({"valor_nota_pagamento": float("nan")}, "valor_nota_pagamento: valor não finito"),
    ({"estado_de_estornado": 2}, "estado_de_estornado_invalido"),
    ({"data_nota_pagamento": "nao-e-data"}, "data_ou_referencia_invalida"),
])
def test_pagamento_invalido_e_rejeitado_com_motivo(campos, motivo):
    empenhos, ids = _empenhos_limpos()
    limpos, descartes, _, _ = limpar_pagamentos([pagamento_bruto(**campos)], empenhos, ids)
    assert limpos == [] and descartes[0]["motivo"] == motivo


def test_valor_pago_vem_da_nota_e_nunca_do_empenhado_a_pagar():
    empenhos, ids = _empenhos_limpos()
    limpos, _, _, _ = limpar_pagamentos([pagamento_bruto()], empenhos, ids)
    assert limpos[0]["valor_pago"] == Decimal("600.00")   # valor_empenhado_a_pagar do fixture é 999999.99


def test_pagamento_duplicado_idem_conta_uma_vez_e_conflitante_e_reportado():
    empenhos, ids = _empenhos_limpos()
    limpos, _, conflitos, _ = limpar_pagamentos([pagamento_bruto(), pagamento_bruto()], empenhos, ids)
    assert len(limpos) == 1 and conflitos == []
    _, _, conflitos, _ = limpar_pagamentos([pagamento_bruto(), pagamento_bruto(valor_nota_pagamento=1.0)], empenhos, ids)
    assert conflitos[0]["campos"] == ["valor_pago"]


# ---------------------------------------------------------------- estornos (LIM-06)

def _pagamentos_limpos():
    empenhos, ids = _empenhos_limpos()
    pagamentos, _, _, _ = limpar_pagamentos(dados_brutos_exemplo()["pagamentos"], empenhos, ids)
    return pagamentos


def test_estorno_conciliado_nao_gera_divergencia_e_marca_o_pagamento_uma_vez():
    pagamentos = _pagamentos_limpos()
    estornos, descartes, divergencias = conciliar_estornos(dados_brutos_exemplo()["estornos"], pagamentos)
    assert len(estornos) == 1 and divergencias == [] and descartes == []
    assert estornos[0]["justificativa"] == "erro de valor" and estornos[0]["data_referencia_doc"] == "202502"
    assert sum(p["estornado"] for p in pagamentos) == 1       # coluna preenchida em todos (bool)
    assert all(isinstance(p["estornado"], bool) for p in pagamentos)


def test_estado_1_sem_estorno_e_estorno_sem_estado_1_sao_divergencias():
    pagamentos = _pagamentos_limpos()
    _, _, sem_estorno = conciliar_estornos([], pagamentos)
    assert [d["tipo"] for d in sem_estorno] == ["estornado_sem_estorno"]
    outro = dados_brutos_exemplo()["estornos"][0] | {"numero_nota_pagamento": "10", "numero_nota_empenho": "0001",
                                                      "data_emissao_empenho": "2025-01-05T00:00:00"}
    _, _, divergencias = conciliar_estornos([outro], pagamentos)
    assert {d["tipo"] for d in divergencias} == {"estorno_com_pagamento_nao_estornado", "estornado_sem_estorno"}


def test_estorno_de_pagamento_fora_do_lote_e_divergencia_e_nao_subtrai_nada():
    outro = dados_brutos_exemplo()["estornos"][0] | {"numero_nota_pagamento": "999"}
    estornos, _, divergencias = conciliar_estornos([outro], [])
    assert len(estornos) == 1 and divergencias[0]["tipo"] == "estorno_sem_pagamento"


# ---------------------------------------------------------------- empresas (LIM-08)

@pytest.mark.parametrize("bruto, esperado", [
    ("ME", "ME"), ("Microempresa (ME)", "ME"), ("01", "ME"), ("1", "ME"),
    ("EPP", "EPP"), ("Empresa de Pequeno Porte (EPP)", "EPP"), ("03", "EPP"),
    ("Demais", "DEMAIS"), ("05", "DEMAIS"),
    (None, "NÃO INFORMADO"), ("", "NÃO INFORMADO"), ("99", "NÃO INFORMADO"), ("Coisa estranha", "NÃO INFORMADO"),
])
def test_porte_por_texto_e_por_codigo(bruto, esperado):
    assert padronizar_porte(bruto) == esperado


def test_nome_empresarial_com_me_nao_define_porte():
    empresa = {"cnpj": "12345678000195", "razao_social": "COMERCIO ME LTDA", "porte_empresa": "Demais",
               "status_consulta": "sucesso", "opcao_mei": "N"}
    assert limpar_empresa(empresa)["porte_empresa"] == "DEMAIS"


def test_mei_e_mpe_e_formatos_de_sim_nao():
    assert classificar_mpe("DEMAIS", True) == "MPE" and classificar_mpe("DEMAIS", False) == "OUTROS"
    assert classificar_mpe("NÃO INFORMADO", None) == "NÃO INFORMADO"
    assert [padronizar_sim_nao(v) for v in ("S", "N", "", None, True)] == [True, False, None, None, True]


def test_consulta_sem_sucesso_nunca_e_classificada_por_presuncao_e_vira_pendencia():
    empresas, pendencias = limpar_empresas(dados_brutos_exemplo()["empresas"])
    pendente = next(e for e in empresas if e["cnpj"] == PENDENTE)
    assert pendente["classificacao_mpe"] == "NÃO INFORMADO" and pendente["porte_empresa"] == "NÃO INFORMADO"
    assert pendente["razao_social"] is None and pendente["status_consulta"] == "timeout"
    assert [p["cnpj"] for p in pendencias] == [PENDENTE] and len(empresas) == 6


def test_empresa_mei_e_codigo_ibge_pelo_nome_do_municipio():
    empresas, _ = limpar_empresas(dados_brutos_exemplo()["empresas"])
    por_cnpj = {e["cnpj"]: e for e in empresas}
    assert por_cnpj[MEI_CE]["classificacao_mpe"] == "MPE" and por_cnpj[MEI_CE]["opcao_mei"] is True
    assert por_cnpj[MEI_CE]["data_inicio_atividade"] == date(2025, 3, 1)
    assert por_cnpj[ME_LOCAL]["codigo_ibge"] == "2300200"                  # Acaraú
    assert por_cnpj[DEMAIS_SP]["codigo_ibge"] is None and por_cnpj[DEMAIS_SP]["uf"] == "SP"
    assert codigo_ibge_ce("Acaraú", "CE") == "2300200" and codigo_ibge_ce("ACARAU", "SP") is None


def test_empresa_repetida_e_cnpj_invalido():
    empresa = dados_brutos_exemplo()["empresas"][0]
    mascarada = empresa | {"cnpj": "11.111.111/0001-91"}
    assert len(limpar_empresas([empresa, mascarada])[0]) == 1
    assert limpar_empresas([empresa | {"cnpj": "123"}])[0] == []


# ---------------------------------------------------------------- pipeline e relatório (LIM-10, LIM-11)

def test_relatorio_da_fixture_fecha_os_totais():
    limpos, relatorio = limpar(dados_brutos_exemplo(), {"codigo_municipio": "004", "ano": 2025, "mes": 1})
    assert relatorio["pronto_para_persistencia"] and relatorio["bloqueios"] == []
    assert relatorio["valor_pago_liquido"] == Decimal(TOTAL_LIQUIDO)
    assert relatorio["valor_estornado"] == Decimal("300.00")
    assert relatorio["valor_pago_bruto"] == relatorio["valor_pago_liquido"] + relatorio["valor_estornado"]
    assert relatorio["valor_empenhado"] == Decimal("178400.00")
    assert relatorio["quantidade_pendencias_cadastrais"] == 1 and relatorio["quantidade_divergencias_estorno"] == 0
    assert relatorio["por_natureza"]["51"]["valor_pago"] == Decimal("100000.00")
    assert relatorio["por_natureza"]["35"]["valor_pago"] == Decimal("0")       # as 7 sempre aparecem
    assert relatorio["por_porte"]["ME"]["valor_pago"] == Decimal("8000.00")
    assert relatorio["contagens"]["pagamentos"] == {"bruto": 11, "limpo": 11}
    assert limpos["pendencias_cadastrais"][0]["cnpj"] == PENDENTE


def test_relatorio_e_serializavel_em_json():
    import json

    _, relatorio = limpar(dados_brutos_exemplo())
    assert json.loads(json.dumps(relatorio, default=str))["pronto_para_persistencia"] is True


def test_orfao_conflito_e_vinculo_quebrado_bloqueiam_a_gravacao():
    brutos = dados_brutos_exemplo()
    brutos["pagamentos"].append(pagamento_bruto(numero_empenho="9999", numero_nota_pagamento="77"))
    _, relatorio = limpar(brutos)
    assert relatorio["pronto_para_persistencia"] is False and relatorio["quantidade_pagamentos_orfaos"] == 1
    assert "1 pagamentos sem empenho" in relatorio["bloqueios"]

    brutos = dados_brutos_exemplo()
    brutos["empenhos"].append(empenho_bruto(valor_empenhado=1.0))      # mesma chave, valor diferente
    assert any("conflitante" in b for b in limpar(brutos)[1]["bloqueios"])

    brutos = dados_brutos_exemplo()
    brutos["unidades_orcamentarias"] = brutos["unidades_orcamentarias"][1:]      # some a unidade do órgão 02/2025
    assert any("sem unidade" in b for b in limpar(brutos)[1]["bloqueios"])

    brutos = dados_brutos_exemplo()
    brutos["empresas"] = [e for e in brutos["empresas"] if e["cnpj"] != ME_LOCAL]
    assert any("sem empresa" in b for b in limpar(brutos)[1]["bloqueios"])


def test_unidades_com_mesmo_codigo_em_orgaos_diferentes_nao_colidem():
    limpos, _ = limpar(dados_brutos_exemplo())
    chaves = {(u["codigo_orgao"], u["exercicio_orcamento"], u["codigo_unidade_orcamentaria"]) for u in limpos["unidades_orcamentarias"]}
    assert chaves == {("02", 2025, "01"), ("05", 2025, "01"), ("02", 2026, "01")}


def test_mes_sem_dados_e_valido():
    vazio = {c: [] for c in ("empenhos", "pagamentos", "estornos", "orgaos", "unidades_orcamentarias", "empresas", "pendencias")}
    limpos, relatorio = limpar(vazio)
    assert relatorio["pronto_para_persistencia"] and relatorio["valor_pago_liquido"] == 0
    assert all(v == [] for v in limpos.values())


def test_entrada_com_chave_ausente_ou_tipo_errado_tem_erro_claro():
    brutos = dados_brutos_exemplo()
    del brutos["estornos"]
    with pytest.raises(ValueError, match="estornos"):
        validar_entrada(brutos)
    with pytest.raises(ValueError, match="listas"):
        validar_entrada({**dados_brutos_exemplo(), "pagamentos": "x"})
    with pytest.raises(ValueError, match="dict"):
        validar_entrada([])


def test_colunas_entregues_ao_banco_sao_exatamente_as_do_modelo():
    from app.models.model import (
        Empenho, Empresa, Estorno, Orgao, Pagamento, PendenciaCadastral, UnidadeOrcamentaria,
    )

    limpos, _ = limpar(dados_brutos_exemplo())
    modelos = {"empresas": Empresa, "orgaos": Orgao, "unidades_orcamentarias": UnidadeOrcamentaria, "empenhos": Empenho,
               "pagamentos": Pagamento, "estornos": Estorno, "pendencias_cadastrais": PendenciaCadastral}
    for nome, modelo in modelos.items():
        esperadas = {c.name for c in modelo.__table__.columns}
        assert limpos[nome], nome
        assert all(set(linha) == esperadas for linha in limpos[nome]), nome
