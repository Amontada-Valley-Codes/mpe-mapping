"""
Análises, KPIs, gráficos e rotas lendo do banco (vw_fato_despesa), sobre a fixture
carregada pelo pipeline real. Valores esperados conferidos à mão a partir de conftest.dados_brutos_exemplo.

Contrato dos gráficos (GRA-20): tests/snapshots/graficos.json guarda título, tipos de traço e
eixos de cada gráfico. Se mudar de propósito:  ATUALIZAR_SNAPSHOTS=1 pytest tests/test_analise_api.py
"""
import json
import os
from datetime import date
from pathlib import Path
from urllib.parse import unquote

import pytest

pytestmark = pytest.mark.banco

SNAPSHOT = Path(__file__).parent / "snapshots" / "graficos.json"


@pytest.fixture(scope="module")
def cliente(base_exemplo):
    from fastapi.testclient import TestClient

    from app.main import app

    return TestClient(app)


@pytest.fixture(autouse=True)
def cache_limpo():
    from app.utils.cache import limpar_cache_api

    limpar_cache_api()


def analise(nome, filtro=None, **parametros):
    from app.analise.analise import executar_analise

    return executar_analise(nome, filtro, **parametros)


def indexado(df, coluna):
    return df.set_index(coluna)


# ---------------------------------------------------------------- análises (ANA-01 a ANA-22)

def test_preparar_dados_valida_colunas_e_le_so_do_banco(base_exemplo):
    from app.analise.analise import exigir_colunas, preparar_dados

    with pytest.raises(ValueError, match="coluna_inexistente"):
        exigir_colunas(["valor_pago", "coluna_inexistente"])
    df = preparar_dados(colunas=["id_pagamento", "valor_pago"])
    assert list(df.columns) == ["id_pagamento", "valor_pago"] and len(df) == 10
    assert df["valor_pago"].dtype == float and df["valor_pago"].sum() == 178100.0


def test_filtros_se_combinam_no_sql(base_exemplo):
    from app.database.consultas import FiltroDespesa
    from app.analise.analise import analisar_por_porte

    def total(**filtro):
        return analisar_por_porte(FiltroDespesa(**filtro))["valor_pago"].sum()

    assert total() == 178100
    assert total(municipio="004", data_inicio="2025-01-01", data_fim="2025-12-31") == 166100   # data do pagamento (RN-04)
    assert total(exercicio=2026) == 2000                                                       # exercício é outro filtro
    assert total(elementos=["51"]) == 100000
    assert total(orgaos=["05"]) == 155000
    assert total(portes=["ME"], elementos=["30"], orgaos=["02"]) == 3000
    assert total(municipio="999") == 0
    assert total(data_inicio="2025-03-10", data_fim="2025-03-10") == 30000                     # fim inclusivo (só o pagamento do dia 10)


def test_valor_do_usuario_nunca_e_concatenado_no_sql(base_exemplo):
    from app.database.consultas import FiltroDespesa
    from app.analise.analise import analisar_por_porte

    malicioso = "30' OR '1'='1"
    assert analisar_por_porte(FiltroDespesa(elementos=[malicioso]))["valor_pago"].sum() == 0


def test_porte_soma_o_total_e_calcula_percentuais(base_exemplo):
    df = indexado(analise("porte"), "porte")
    assert list(df.index) == ["ME", "EPP", "DEMAIS", "NÃO INFORMADO"]
    assert df["valor_pago"].to_dict() == {"ME": 8000.0, "EPP": 100000.0, "DEMAIS": 70100.0, "NÃO INFORMADO": 0.0}
    assert df["valor_pago"].sum() == 178100 and df["qtd_fornecedores"].to_dict()["ME"] == 2
    assert df["percentual_valor"].sum() == pytest.approx(100)
    assert df["qtd_pagamentos"].dtype.kind == "i"
    mpe = indexado(analise("porte", por="classificacao"), "classificacao_mpe")
    assert mpe.loc["MPE", "valor_pago"] == 108000 and mpe.loc["OUTROS", "valor_pago"] == 70100
    with pytest.raises(ValueError, match="por deve ser"):
        analise("porte", por="natureza")


def test_as_7_naturezas_aparecem_mesmo_com_valor_zero(base_exemplo):
    df = indexado(analise("natureza"), "elemento")
    assert list(df.index) == ["30", "32", "35", "39", "40", "51", "52"]          # OUTRA só se houver valor pago
    assert df["valor_pago"].to_dict() == {"30": 3100.0, "32": 5000.0, "35": 0.0, "39": 70000.0, "40": 0.0, "51": 100000.0, "52": 0.0}
    assert df["percentual_total"].sum() == pytest.approx(100)


def test_matriz_natureza_porte_soma_100_por_natureza(base_exemplo):
    df = analise("natureza-porte")
    com_valor = df[df.groupby("categoria")["valor_pago"].transform("sum") > 0]
    assert com_valor.groupby("categoria")["percentual_dentro_natureza"].sum().round(6).eq(100).all()
    assert len(df) == 7 * 4
    mpe = indexado(analise("natureza-mpe"), "categoria")
    assert mpe.loc["Material de Consumo", "share_mpe"] == pytest.approx(3000 / 3100 * 100)
    assert mpe["share_mpe"].isna().sum() == 3                                   # naturezas sem despesa: nulo, e não 0%


def test_orgao_e_unidade_com_share_mpe_e_posicao(base_exemplo):
    orgaos = analise("orgao")
    assert orgaos["orgao"].tolist() == ["Secretaria de Educação", "Gabinete da Prefeita"]
    assert orgaos["share_mpe"].round(2).tolist() == [67.74, 12.99] and orgaos["posicao"].tolist() == [1, 2]
    unidades = analise("unidade")                                              # chave órgão + unidade
    assert len(unidades) == 2 and set(unidades["unidade"]) == {"Escolas", "Gabinete"}


def test_mensal_tem_zeros_nos_meses_sem_pagamento_e_acumulado_no_ano(base_exemplo):
    df = analise("mensal")
    assert df["ano_mes"].nunique() == 13                                       # 2025-01 .. 2026-01, sem buracos
    epp = df[df["porte"] == "EPP"].set_index("ano_mes")
    assert epp.loc["2025-04", "valor_pago"] == 0 and epp.loc["2025-12", "valor_acumulado"] == 90000
    assert epp.loc["2026-01", "valor_acumulado"] == 10000                       # o acumulado recomeça a cada ano
    assert df["valor_pago"].sum() == 178100
    assert set(analise("mensal", por="classificacao")["classificacao_mpe"]) == {"MPE", "OUTROS", "NÃO INFORMADO"} - {"NÃO INFORMADO"}


def test_anual_com_variacao_e_sem_divisao_por_zero(base_exemplo):
    df = indexado(analise("anual"), "ano")
    assert df.loc[2025, "valor_mpe"] == 96000 and df.loc[2025, "valor_total"] == 166100
    assert df.loc[2026, "share_mpe"] == 100 and df.loc[2026, "variacao_valor_mpe"] == -84000
    assert df.loc[2026, "variacao_percentual_valor_mpe"] == pytest.approx(-87.5)
    assert df["variacao_pp_share_mpe"].isna().tolist() == [True, False]        # ano anterior ausente: nulo
    assert analise("mpe-anual").equals(analise("anual"))                       # alias antigo


def test_execucao_conta_o_empenhado_uma_vez_por_empenho(base_exemplo):
    df = indexado(analise("execucao"), "grupo")
    assert df.loc["EPP", "valor_empenhado"] == 100000 and df.loc["EPP", "valor_pago"] == 100000   # 3 pagamentos, 1 empenho
    assert df.loc["DEMAIS", "qtd_empenhos"] == 3 and df.loc["ME", "taxa_execucao"] == 100


def test_prazo_usa_mediana_e_manda_negativos_para_o_diagnostico(base_exemplo):
    df = indexado(analise("prazo"), "grupo")
    assert df.loc["ME", "mediana_dias"] == 15 and df.loc["EPP", "mediana_dias"] == 59
    assert df.loc["DEMAIS", "prazos_negativos"] == 1 and df.loc["DEMAIS", "qtd"] == 2     # o prazo de -5 dias ficou de fora
    assert df.loc["DEMAIS", "min_dias"] == 8
    diag = indexado(analise("diagnostico"), "indicador")["valor"]
    assert diag["pagamentos com prazo negativo"] == 1


def test_restos_a_pagar_usa_a_coluna_da_view(base_exemplo):
    df = indexado(analise("restos-a-pagar"), "porte")
    assert df.loc["EPP", "valor_restos"] == 10000 and df.loc["EPP", "percentual_do_total_restos"] == 100


def test_concentracao_hhi_e_pareto(base_exemplo):
    top = analise("fornecedores", top=3)
    assert len(top) == 3 and top["razao_social"].iloc[0] == "CONSTRUTORA FORTALEZA EPP"
    assert top["percentual_acumulado"].iloc[-1] == pytest.approx(95.508, abs=1e-3)       # % sobre o total de todos
    geral = indexado(analise("concentracao"), "grupo").loc["GERAL"]
    assert geral["hhi"] == pytest.approx(4080.76, abs=0.01) and 0 <= geral["hhi"] <= 10000
    assert geral["cnpjs_para_80_percentual"] == 2 and geral["qtd_fornecedores"] == 5


def test_origem_pelo_codigo_ibge_e_nao_pelo_nome(base_exemplo):
    df = indexado(analise("origem"), "origem")
    assert df["valor_pago"].to_dict() == {"LOCAL": 3000.0, "CEARÁ": 155100.0, "OUTRA UF": 20000.0, "NÃO INFORMADO": 0.0}
    por_municipio = indexado(analise("origem-municipio"), "municipio_empresa")
    assert por_municipio.loc["FORTALEZA", "ibge_empresa"] == "2304400" and por_municipio.loc["SAO PAULO", "uf_empresa"] == "SP"
    assert analise("origem-por-porte").query("origem == 'LOCAL' and porte == 'ME'")["valor_pago"].iloc[0] == 3000


def test_setor_perfil_faixas_e_funcao(base_exemplo):
    setor = indexado(analise("setor"), "cnae_divisao")
    assert setor.loc["41", "nome_divisao"] == "Construção de edifícios" and setor["valor_pago"].sum() == 178100
    perfil = analise("perfil-mpe").set_index(["dimensao", "categoria"])["fornecedores"]
    assert perfil[("idade", "Menos de 1 ano")] == 1 and perfil[("idade", "5 a 10 anos")] == 2 and perfil[("mei", "Sim")] == 1
    faixas = analise("faixas-valor")
    assert faixas.loc[faixas["ate_80_mil"], "valor_empenhado"].sum() == 78100 and faixas["qtd_empenhos"].sum() == 7
    funcao = indexado(analise("funcao"), "funcao")
    assert funcao.loc["Educação", "valor_pago"] == 150000 and funcao.loc["Saúde", "share_mpe"] == 100


def test_novos_fornecedores_retencao_e_aviso_com_um_exercicio(base_exemplo):
    from app.database.consultas import FiltroDespesa

    df = analise("novos-fornecedores").set_index("porte")
    assert df.loc["ME", "retidos"] == 1 and df.loc["ME", "base_anterior"] == 2 and df.loc["ME", "taxa_retencao"] == 50
    assert df.loc["EPP", "novos"] == 0
    sozinho = analise("novos-fornecedores", FiltroDespesa(exercicio=2025, elementos=["30"]))
    assert sozinho.empty and "2 exercícios" in sozinho.attrs["aviso"]


def test_estornos_e_alertas(base_exemplo):
    df = indexado(analise("estornos"), "grupo")
    assert df.loc["NÃO INFORMADO", "valor_estornado"] == 300 and df.loc["NÃO INFORMADO", "taxa_estorno"] == 100
    assert df.loc["EPP", "valor_estornado"] == 0
    assert indexado(analise("estornos", por="natureza"), "grupo")["valor_estornado"].sum() == 300
    alertas = analise("alertas").set_index("tipo")
    assert alertas.loc["situacao_cadastral_atual_nao_ativa", "cnpj"] == "33333333000191"
    assert alertas.loc["empresa_aberta_apos_empenho", "cnpj"] == "55555555000191"
    assert "Indício" in alertas["observacao"].iloc[0] and "socio" not in " ".join(alertas.columns).lower()


def test_diagnostico_le_relatorios_controle_e_pendencias(base_exemplo):
    diag = indexado(analise("diagnostico"), "indicador")["valor"]
    assert diag["pagamentos no recorte"] == 10 and diag["empresas com cadastro pendente"] == 1
    assert diag["meses carregados"] == 1 and diag["relatórios de limpeza reprovados"] == 0
    assert diag["% do valor com porte desconhecido"] == 0


def test_todas_as_analises_rodam_e_sao_acessiveis_por_nome(base_exemplo):
    from app.analise.analise import ANALISES, executar_analises

    resultado = executar_analises()
    assert set(resultado) == set(ANALISES) and len(ANALISES) >= 25
    assert not resultado["porte"].empty and not resultado["alertas"].empty


# ---------------------------------------------------------------- KPIs (KPI-00 a KPI-18)

def test_kpis_principais_com_valores_conferidos_a_mao(base_exemplo):
    from app.kpis.kpis import calcular_kpis

    resultado = calcular_kpis()
    kpis = {k["chave"]: k for k in resultado["kpis"]}
    assert resultado["cobertura_cadastral"] == 100 and resultado["alerta_cobertura"] is False
    assert all({"valor", "unidade", "numerador", "denominador", "formula", "cobertura"} <= set(k) for k in kpis.values())
    assert all(k["cobertura"] == 100 for k in kpis.values())                      # nenhum percentual sem a cobertura ao lado
    # KPI-18: regressão com a fixture (a validação do caso real de Acaraú está em test_regressao_acarau_2025)
    assert kpis["share_financeiro_mpe"]["valor"] == 60.64
    assert (kpis["share_financeiro_mpe"]["numerador"], kpis["share_financeiro_mpe"]["denominador"]) == (108000, 178100)
    assert kpis["share_fornecedores_mpe"]["valor"] == 60 and kpis["share_pagamentos_mpe"]["valor"] == 70
    assert kpis["cobertura_cadastral"]["valor"] == 100
    assert kpis["share_empenhado_mpe"]["valor"] == 60.64                               # empenho contado uma vez
    assert kpis["variacao_share_mpe"]["valor"] == 42.2
    assert kpis["prazo_mediano_gap"]["valor"] == 31 and kpis["prazo_mediano_gap"]["detalhes"]["gap_dias"] == -140
    assert kpis["participacao_mpes_locais"]["valor"] == 1.68
    assert kpis["concentracao_hhi"]["valor"] == 4080.76
    assert kpis["taxa_estorno"]["valor"] == pytest.approx(0.17)
    assert kpis["restos_a_pagar_mpe"]["valor"] == 100 and kpis["share_mpe_ate_80_mil"]["valor"] == 10.24
    assert kpis["orgaos_acima_da_meta"]["valor"] == 50
    por_natureza = {k["chave"]: k["valor"] for k in resultado["kpis"] if k["id"] == "KPI-04"}
    assert len(por_natureza) == 7 and por_natureza["share_mpe_natureza_35"] is None      # nulo, e não 0%
    assert por_natureza["share_mpe_natureza_39"] == 0


def test_kpi_sem_base_devolve_nulo_e_meta_e_configuravel(base_exemplo):
    from app.database.consultas import FiltroDespesa
    from app.kpis.kpis import calcular_kpis

    um_ano = {k["chave"]: k for k in calcular_kpis(FiltroDespesa(data_inicio="2025-01-01", data_fim="2025-12-31"))["kpis"]}
    assert um_ano["variacao_share_mpe"]["valor"] is None                           # ano anterior ausente
    assert um_ano["novos_fornecedores_mpe"]["valor"] is None and "aviso" in um_ano["novos_fornecedores_mpe"]["detalhes"]
    exigente = {k["chave"]: k for k in calcular_kpis(meta=70)["kpis"]}
    assert exigente["orgaos_acima_da_meta"]["valor"] == 0 and exigente["orgaos_acima_da_meta"]["detalhes"]["meta"] == 70


def test_cobertura_abaixo_de_95_dispara_alerta(base_exemplo):
    from app.database.consultas import FiltroDespesa
    from app.kpis.kpis import calcular_kpis

    vazio = calcular_kpis(FiltroDespesa(portes=["NÃO INFORMADO"]))      # recorte sem despesa: tudo nulo, sem erro
    assert vazio["cobertura_cadastral"] is None and vazio["alerta_cobertura"] is False
    assert all(k["valor"] is None for k in vazio["kpis"] if k["id"] in ("KPI-01", "KPI-02", "KPI-03", "KPI-05"))
    assert calcular_kpis(FiltroDespesa(portes=["ME"]))["alerta_cobertura"] is False


# ---------------------------------------------------------------- gráficos (GRA-00 a GRA-20)

def _contrato(fig) -> dict:
    return {
        "titulo": fig.layout.title.text,
        "tracos": [t.type for t in fig.data],
        "eixo_x": fig.layout.xaxis.title.text if fig.layout.xaxis.title else None,
        "eixo_y": fig.layout.yaxis.title.text if fig.layout.yaxis.title else None,
        "separadores": fig.layout.separators,
    }


def _ler_direto(base_exemplo):
    from app.analise.analise import executar_analise
    from app.database.consultas import FiltroDespesa
    from app.kpis.kpis import calcular_kpis

    filtro = FiltroDespesa()

    def ler(nome, **parametros):
        return calcular_kpis(filtro) if nome == "kpis" else executar_analise(nome, filtro, **parametros)

    return ler


def test_todos_os_graficos_seguem_o_contrato_do_snapshot(base_exemplo, monkeypatch):
    from app.graficos import grafico

    class DataFixa(date):
        @classmethod
        def today(cls):
            return cls(2025, 1, 15)

    monkeypatch.setattr(grafico, "date", DataFixa)       # o marcador do mês corrente não pode depender do relógio
    ler = _ler_direto(base_exemplo)
    atual = {nome: _contrato(grafico.construir(nome, ler, "Teste")) for nome in grafico.GRAFICOS}

    if os.getenv("ATUALIZAR_SNAPSHOTS"):
        SNAPSHOT.parent.mkdir(exist_ok=True)
        SNAPSHOT.write_text(json.dumps(atual, ensure_ascii=False, indent=2, sort_keys=True) + "\n", encoding="utf-8")
    esperado = json.loads(SNAPSHOT.read_text(encoding="utf-8"))
    assert atual == esperado, "O contrato de algum gráfico mudou. Se foi de propósito: ATUALIZAR_SNAPSHOTS=1"


def test_padrao_visual_cores_fixas_brl_e_ressalva_do_porte(base_exemplo):
    from app.graficos import grafico

    assert grafico.brl(1234567.891) == "R$ 1.234.567,89"
    fig = grafico.construir("valor-por-porte", _ler_direto(base_exemplo), "Acaraú · 2025")
    cores = {t.name: t.marker.color for t in fig.data}
    assert cores == {p: grafico.CORES_PORTE[p] for p in cores} and fig.layout.separators == ",."
    assert "Acaraú · 2025" in fig.layout.title.text
    assert any("cadastro atual" in a.text for a in fig.layout.annotations)
    assert any("R$" in str(t.text) for t in grafico.construir("valor-por-natureza", _ler_direto(base_exemplo)).data)


def test_grafico_valor_mpe_por_natureza_esta_liberado(base_exemplo):
    from app.graficos import grafico

    fig = grafico.construir("valor-mpe-por-natureza", _ler_direto(base_exemplo))
    por_grupo = {t.name: sum(t.y) for t in fig.data}
    assert por_grupo == {"MPE": 108000, "Demais": 70100}


def test_pareto_acumula_ate_100_e_heatmap_alterna_valor_e_share(base_exemplo):
    from app.graficos import grafico

    ler = _ler_direto(base_exemplo)
    linha = next(t for t in grafico.construir("pareto-fornecedores", ler).data if t.name == "% acumulado")
    assert max(linha.y) == pytest.approx(100)
    em_valor = grafico.construir("heatmap-mes-natureza", ler, modo="valor").data[0].z
    em_share = grafico.construir("heatmap-mes-natureza", ler, modo="share").data[0].z
    assert em_valor.max() > 100 and em_share.max() <= 100
    with pytest.raises(ValueError):
        grafico.construir("heatmap-mes-natureza", ler, modo="outro")


def test_grafico_que_exige_dois_exercicios_avisa(base_exemplo):
    from app.analise.analise import executar_analise
    from app.database.consultas import FiltroDespesa
    from app.graficos import grafico

    filtro = FiltroDespesa(data_inicio="2025-01-01", data_fim="2025-12-31")      # um só ano de pagamento
    ler = lambda nome, **kw: executar_analise(nome, filtro, **kw)  # noqa: E731
    with pytest.raises(grafico.GraficoIndisponivel, match="2 exercícios"):
        grafico.construir("waterfall-variacao-anual", ler)


# ---------------------------------------------------------------- rotas (ANA-23, GRA-20, KPI-00)

def test_catalogo_lista_todos_com_titulo_e_descricao(cliente):
    from app.graficos.grafico import GRAFICOS

    catalogo = cliente.get("/graficos").json()
    assert len(catalogo) == len(GRAFICOS) >= 30
    assert all(g["titulo"] and g["descricao"] and g["rota"] == f"/graficos/{g['nome']}" for g in catalogo)


def test_todas_as_rotas_de_grafico_respondem_json_do_plotly(cliente):
    for grafico in cliente.get("/graficos").json():
        resposta = cliente.get(grafico["rota"], params={"municipio_codigo": "004"})
        assert resposta.status_code == 200, (grafico["nome"], resposta.text[:200])
        assert {"data", "layout"} <= set(resposta.json())


def test_rotas_antigas_continuam_respondendo(cliente):
    for antiga in ("/graficos_coluna", "/graficos_pizza", "/graficos_valor_por_natureza"):
        assert cliente.get(antiga).status_code == 200
    assert cliente.get("/analise/mpe-anual").status_code == 200
    assert cliente.get("/municipios").json()["elements"]


def test_rota_de_analise_por_nome_com_parametros_e_erros_claros(cliente):
    assert cliente.get("/analise/porte", params={"municipio_codigo": "4"}).json()[0]["porte"] == "ME"     # código sem zeros
    assert cliente.get("/analise/fornecedores", params={"top": 2}).json().__len__() == 2
    assert cliente.get("/analise/mensal", params={"por": "natureza"}).json()[0]["categoria_despesa"]
    erro = cliente.get("/analise/nao-existe")
    assert erro.status_code == 404 and "porte" in erro.json()["detail"]
    assert cliente.get("/analise/porte", params={"top": 2}).status_code == 200          # a rota não declara `top`: ignorado
    assert cliente.get("/analise/porte", params={"por": "xyz"}).status_code == 422
    assert cliente.get("/analise/porte", params={"ano_inicio": "20251301"}).status_code == 422
    assert cliente.get("/analise/porte", params={"ano_inicio": "2026", "ano_fim": "2025"}).status_code == 422


def test_filtro_sem_dados_e_404_claro_e_o_diagnostico_continua_disponivel(cliente):
    for rota in ("/analise/porte", "/analise", "/kpis", "/graficos/valor-por-porte"):
        resposta = cliente.get(rota, params={"municipio_codigo": "999"})
        assert resposta.status_code == 404 and "Sem despesas" in resposta.json()["detail"], rota
    assert cliente.get("/analise/diagnostico", params={"municipio_codigo": "999"}).status_code == 200


def test_analise_completa_traz_o_bloco_diagnostico(cliente):
    completa = cliente.get("/analise").json()
    assert {"porte", "natureza", "mensal", "anual", "diagnostico", "novos_fornecedores"} <= set(completa)
    assert any(i["indicador"] == "meses carregados" for i in completa["diagnostico"])


def test_rota_kpis(cliente):
    resposta = cliente.get("/kpis", params={"municipio_codigo": "004", "ano_inicio": "2025", "ano_fim": "2025"}).json()
    assert resposta["cobertura_cadastral"] == 100 and len(resposta["kpis"]) == 24
    assert cliente.get("/kpis", params={"meta": 70}).json()["kpis"][-1]["detalhes"]["meta"] == 70


def test_aviso_de_historico_curto_vai_no_cabecalho(cliente):
    resposta = cliente.get("/analise/novos-fornecedores", params={"exercicio": 2025, "elemento": "30"})
    assert resposta.status_code == 200 and resposta.json() == [] and "2 exercícios" in unquote(resposta.headers["x-aviso"])


def test_grafico_com_parametros_e_404_quando_falta_dado(cliente):
    assert cliente.get("/graficos/ranking-orgaos", params={"top": 1, "ordem": "menores"}).status_code == 200
    assert cliente.get("/graficos/heatmap-mes-natureza", params={"modo": "share"}).status_code == 200
    assert cliente.get("/graficos/valor-por-porte", params={"top": 3}).status_code == 200    # não declarado: ignorado
    assert cliente.get("/graficos/ranking-orgaos", params={"ordem": "tanto-faz"}).status_code == 422
    sem_historico = cliente.get("/graficos/waterfall-variacao-anual", params={"ano_inicio": 2025, "ano_fim": 2025})
    assert sem_historico.status_code == 404 and "2 exercícios" in sem_historico.json()["detail"]


def test_cache_da_api_e_limpo_por_recarregar(cliente):
    from app.utils.cache import cache_api

    cliente.get("/analise/porte")
    assert cache_api.limpar() > 0
    cliente.get("/analise/porte")
    assert cliente.post("/recarregar").json()["entradas"] > 0


# ---------------------------------------------------------------- documentação das rotas (/docs)

def test_toda_rota_do_painel_tem_resumo_descricao_e_tag_propria(cliente):
    from app.main import app

    esquema = app.openapi()
    painel = {c: ops["get"] for c, ops in esquema["paths"].items() if c.startswith(("/analise", "/graficos", "/kpis")) and "get" in ops}
    assert len(painel) >= 60
    for caminho, op in painel.items():
        assert op.get("summary") and op.get("description"), caminho
        assert op["tags"], caminho
    tags_declaradas = {t["name"] for t in esquema["tags"]}
    usadas = {t for op in esquema["paths"].values() for o in op.values() for t in o["tags"]}
    assert usadas <= tags_declaradas                                          # toda seção do /docs tem descrição
    assert "Filtros" in esquema["info"]["description"] and "404" in esquema["info"]["description"]


def test_as_colunas_documentadas_de_cada_analise_sao_as_que_ela_devolve(base_exemplo):
    from app.analise.analise import ANALISES, INFO, executar_analise

    assert set(INFO) == set(ANALISES)
    for nome in ANALISES:
        assert list(executar_analise(nome).columns) == INFO[nome]["colunas"], nome


def test_a_rota_so_lista_os_parametros_que_aceita(cliente):
    from app.main import app

    caminhos = app.openapi()["paths"]
    nomes = lambda c: {p["name"] for p in caminhos[c]["get"]["parameters"]}  # noqa: E731
    filtros = {"municipio_codigo", "ano_inicio", "ano_fim", "exercicio", "elemento", "orgao", "porte"}
    assert nomes("/analise/porte") == filtros | {"por"}
    assert nomes("/analise/fornecedores") == filtros | {"top"}
    assert nomes("/analise/anual") == filtros
    assert nomes("/graficos/ranking-orgaos") == filtros | {"top", "ordem"}
    assert nomes("/graficos/heatmap-mes-natureza") == filtros | {"modo"}
    assert nomes("/graficos/valor-por-porte") == filtros
    assert nomes("/kpis") == filtros | {"meta"}


def test_catalogo_de_analises_e_de_graficos_dizem_o_que_cada_um_faz(cliente):
    analises = cliente.get("/analise/catalogo").json()
    assert len(analises) >= 25 and all(a["grupo"] and a["descricao"] and a["colunas"] and a["rota"] for a in analises)
    mensal = next(a for a in analises if a["nome"] == "mensal")
    assert mensal["parametros"] == ["por"] and "natureza" in mensal["valores_de_por"]
    graficos = {g["nome"]: g for g in cliente.get("/graficos").json()}
    assert graficos["ranking-orgaos"]["analises"] == ["orgao"] and graficos["ranking-orgaos"]["grupo"] == "Órgãos"
    assert {p["nome"] for p in graficos["ranking-orgaos"]["parametros"]} == {"top", "ordem"}
    assert graficos["cartoes-kpi"]["analises"] == ["kpis"]


def test_kpi_individual_por_chave_e_referencias(cliente):
    kpi = cliente.get("/kpis/share_financeiro_mpe", params={"municipio_codigo": "004"}).json()
    assert kpi["id"] == "KPI-01" and kpi["valor"] == 60.64 and kpi["formula"]
    natureza = cliente.get("/kpis/share_mpe_natureza_30").json()
    assert natureza["detalhes"]["elemento"] == "30"
    erro = cliente.get("/kpis/nao_existe")
    assert erro.status_code == 404 and "share_financeiro_mpe" in erro.json()["detail"]
    assert [n["elemento"] for n in cliente.get("/referencias/naturezas").json()] == ["30", "32", "35", "39", "40", "51", "52"]
    portes = {p["porte"]: p["classificacao_mpe"] for p in cliente.get("/referencias/portes").json()}
    assert portes["EPP"] == "MPE" and portes["DEMAIS"] == "OUTROS"
