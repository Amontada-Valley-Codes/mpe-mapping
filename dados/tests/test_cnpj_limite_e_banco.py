from types import SimpleNamespace

import pytest

from app.database.empresas_existentes import empresa_bruta_do_registro
from app.ingestion import ingestao, opencnpj
from app.ingestion.opencnpj import LimitadorTaxa
from app.limpeza.limpar_empresas import limpar_empresa


class Relogio:
    def __init__(self):
        self.agora = 1000.0

    def __call__(self):
        return self.agora

    def dormir(self, segundos):
        self.agora += segundos


def test_limitador_nunca_passa_de_100_por_janela():
    relogio = Relogio()
    limitador = LimitadorTaxa(100, 60, relogio=relogio, dormir=relogio.dormir)
    saidas = []
    for _ in range(450):
        limitador.aguardar()
        saidas.append(relogio())

    for i, inicio in enumerate(saidas):
        na_janela = [t for t in saidas[i:] if t - inicio < 60]
        assert len(na_janela) <= 100
    # as 100 primeiras saem sem espera; a 101ª espera a janela abrir
    assert saidas[99] == saidas[0]
    assert saidas[100] - saidas[0] >= 60


class SessaoFalsa:
    def __init__(self, respostas):
        self.respostas = list(respostas)
        self.chamadas = 0

    def get(self, *_, **__):
        self.chamadas += 1
        return self.respostas.pop(0)


class Resposta:
    def __init__(self, status, corpo=None):
        self.status_code = status
        self._corpo = corpo
        self.headers = {}

    def __enter__(self):
        return self

    def __exit__(self, *_):
        return False

    def json(self):
        return self._corpo

    def raise_for_status(self):
        pass


def test_cada_tentativa_http_passa_pelo_limitador(monkeypatch):
    reservas = []
    monkeypatch.setattr(opencnpj.LIMITADOR, "aguardar", lambda: reservas.append(1))
    monkeypatch.setattr(opencnpj.time, "sleep", lambda _: None)
    cnpj = "11222333000181"
    sessao = SessaoFalsa([Resposta(503), Resposta(200, {"cnpj": cnpj})])

    resultado = opencnpj.buscar_empresa_opencnpj(cnpj, detalhar=True, sessao=sessao)

    assert resultado["status"] == "sucesso"
    assert sessao.chamadas == 2 and len(reservas) == 2


def _empenho(cnpj, numero):
    return {
        "codigo_municipio": "010", "exercicio_orcamento": "2026", "codigo_orgao": "01",
        "codigo_unidade_orcamentaria": "01", "data_emissao_empenho": "2026-01-10",
        "numero_empenho": numero, "numero_nota_empenho": numero,
        "codigo_tipo_negociante": "1", "numero_documento_negociante": cnpj,
        "codigo_elemento_despesa": "33903000",
    }


def test_cnpj_que_ja_esta_no_banco_nao_vai_ao_opencnpj(monkeypatch):
    novo, existente = "11222333000181", "45183459000106"
    monkeypatch.setattr(ingestao, "buscar_documentos_tce", lambda *a, **k: {
        "empenhos": [_empenho(novo, "1"), _empenho(existente, "2"), _empenho(existente, "3")],
        "pagamentos": [], "estornos": [],
    })
    consultados = []

    def consulta_falsa(cnpj, detalhar=False, *, sessao=None):
        consultados.append(cnpj)
        return {"cnpj": cnpj, "status": "sucesso", "erro": None,
                "dados": {"cnpj": cnpj, "razao_social": "NOVA LTDA"}}

    monkeypatch.setattr(ingestao, "buscar_empresa_opencnpj", consulta_falsa)
    banco = {existente: {"cnpj": existente, "razao_social": "ANTIGA SA", "status_consulta": "sucesso"}}
    pedidos = []

    def no_banco(cnpjs):
        pedidos.append(list(cnpjs))
        return {c: banco[c] for c in cnpjs if c in banco}

    dados = ingestao.buscar_dados("010", "20260101", "20260131", empresas_no_banco=no_banco)

    assert consultados == [novo]
    assert pedidos == [[novo, existente]]
    por_cnpj = {e["cnpj"]: e for e in dados["empresas"]}
    assert por_cnpj[existente]["status_consulta"] == "sucesso"
    assert por_cnpj[existente]["fonte_cadastral"] == "banco_de_dados"
    assert por_cnpj[existente]["razao_social"] == "ANTIGA SA"
    assert por_cnpj[existente]["indices_empenhos"] == [1, 2]
    assert por_cnpj[novo]["status_consulta"] == "sucesso"
    assert dados["pendencias"] == []


def test_sem_funcao_do_banco_consulta_todos(monkeypatch):
    cnpj = "11222333000181"
    monkeypatch.setattr(ingestao, "buscar_documentos_tce", lambda *a, **k: {
        "empenhos": [_empenho(cnpj, "1")], "pagamentos": [], "estornos": []})
    consultados = []
    monkeypatch.setattr(ingestao, "buscar_empresa_opencnpj", lambda c, detalhar=False, *, sessao=None:
                        consultados.append(c) or {"cnpj": c, "status": "sucesso", "erro": None,
                                                  "dados": {"cnpj": c, "razao_social": "X"}})
    ingestao.buscar_dados("010", "20260101", "20260131")
    assert consultados == [cnpj]


@pytest.mark.parametrize("porte,mei,simples", [
    ("Microempresa (ME)", "N", "S"), ("Empresa de Pequeno Porte (EPP)", "N", "N"), ("Demais", "N", "N"),
    ("Demais", "S", "S"), (None, "S", None), (None, "N", None), ("Outro texto", "N", "N"),
])
def test_cadastro_do_banco_volta_igual_pela_limpeza(porte, mei, simples):
    bruto = {"cnpj": "11222333000181", "razao_social": "Empresa  X LTDA", "nome_fantasia": None,
             "situacao_cadastral": "Ativa", "municipio": "Acaraú", "uf": "CE",
             "natureza_juridica": "Sociedade", "cnae_principal": "4711301",
             "porte_empresa": porte, "opcao_mei": mei, "opcao_simples": simples,
             "data_inicio_atividade": "2019-03-04", "status_consulta": "sucesso",
             "consultado_em": "2026-10-01T10:00:00-03:00"}
    gravado = limpar_empresa(bruto)
    assert gravado["razao_social"] == "Empresa X LTDA"  # não virou linha em branco
    registro = SimpleNamespace(**{**gravado, "consultado_em": gravado["consultado_em"]})
    assert limpar_empresa(empresa_bruta_do_registro(registro)) == gravado


def test_linha_antiga_sem_status_continua_mpe_pelo_mei():
    antiga = SimpleNamespace(
        cnpj="11222333000181", razao_social="MEI JOAO", nome_fantasia=None, situacao_cadastral="ATIVA",
        municipio="Acaraú", uf="CE", natureza_juridica=None, cnae_principal=None,
        porte_empresa="DEMAIS", classificacao_mpe="MPE", opcao_simples=None, opcao_mei=None,
        data_inicio_atividade=None, status_consulta=None, consultado_em=None)
    limpa = limpar_empresa(empresa_bruta_do_registro(antiga))
    assert limpa["classificacao_mpe"] == "MPE" and limpa["razao_social"] == "MEI JOAO"
    assert limpa["status_consulta"] == "sucesso"


# --- bloqueio 403 do OpenCNPJ (Cloudflare) ---------------------------------------------------

def test_403_vira_bloqueado_e_nao_repete(monkeypatch):
    monkeypatch.setattr(opencnpj.LIMITADOR, "aguardar", lambda: None)
    monkeypatch.setattr(opencnpj.time, "sleep", lambda _: None)
    sessao = SessaoFalsa([Resposta(403), Resposta(200, {"cnpj": "11222333000181"})])

    resultado = opencnpj.buscar_empresa_opencnpj("11222333000181", detalhar=True, sessao=sessao)

    assert resultado["status"] == "bloqueado"
    assert sessao.chamadas == 1


def test_buscar_dados_para_na_primeira_consulta_bloqueada(monkeypatch):
    cnpjs = ["11222333000181", "45183459000106", "07040108000157", "00000000000191"]
    monkeypatch.setattr(ingestao, "buscar_documentos_tce", lambda *a, **k: {
        "empenhos": [_empenho(c, str(i)) for i, c in enumerate(cnpjs)], "pagamentos": [], "estornos": []})
    consultados = []

    def consulta_falsa(cnpj, detalhar=False, *, sessao=None):
        consultados.append(cnpj)
        return {"cnpj": cnpj, "status": "bloqueado", "dados": None, "erro": "HTTP 403 no OpenCNPJ"}

    monkeypatch.setattr(ingestao, "buscar_empresa_opencnpj", consulta_falsa)

    with pytest.raises(opencnpj.OpenCNPJBloqueado):
        ingestao.buscar_dados("010", "20260101", "20260131", workers_cnpj=1)

    assert consultados == cnpjs[:1]


def test_fluxo_ingestao_para_tudo_quando_o_opencnpj_bloqueia(monkeypatch):
    import os
    os.environ.setdefault("DADOS_DATABASE_URL", "postgresql://u:p@localhost:5432/x")
    from app.service import fluxo_ingestao as fluxo

    chamadas, falhas_registradas = [], []
    monkeypatch.setattr(fluxo, "criar_tabela_controle", lambda: None)
    monkeypatch.setattr(fluxo, "iniciar_controle", lambda *a, **k: True)
    monkeypatch.setattr(fluxo, "registrar_falha", lambda m, a, me, erro, **k: falhas_registradas.append((m, a, me, erro)))
    monkeypatch.setattr(fluxo.time, "sleep", lambda _: pytest.fail("não deveria esperar entre meses"))
    monkeypatch.setattr(fluxo, "_atualizar_leitura", lambda: pytest.fail("nada foi gravado"))

    def bloqueado(municipio, *a, **k):
        chamadas.append(municipio)
        raise opencnpj.OpenCNPJBloqueado("HTTP 403 no OpenCNPJ | CNPJ 11222333000181")

    monkeypatch.setattr(fluxo, "buscar_dados", bloqueado)

    resultado = fluxo.fluxo_ingestao(municipios=["002", "003", "004"], data_inicial="20250101",
                                     data_final="20250331", pausa_segundos=3)

    assert chamadas == ["002"]  # nenhum outro município nem mês foi tentado
    assert len(falhas_registradas) == 1 and falhas_registradas[0][:3] == ("002", 2025, 1)
    assert resultado["status"] == "erro"
    assert resultado["total_falhas"] == 1
    assert resultado["interrompida"]["municipio"] == "002"
    assert resultado["total_etapas"] == 9 and resultado["etapas_concluidas"] == 0
