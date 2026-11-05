"""Base local do CNPJ: importação dos zips da RFB (sintéticos, sem rede) e consulta pela ingestão."""
import csv
import io
import shutil
import zipfile
from datetime import date

import pytest
from sqlalchemy import text

from app.ingestion import cnpj_local, ingestao

pytestmark = pytest.mark.banco


def _zip(destino, linhas):
    texto = io.StringIO()
    csv.writer(texto, delimiter=";", quoting=csv.QUOTE_ALL, lineterminator="\n").writerows(linhas)
    with zipfile.ZipFile(destino, "w") as pacote:
        if linhas:
            pacote.writestr("dados.csv", texto.getvalue().encode("latin-1"))


def _estabelecimento(basico, ordem, dv, fantasia, situacao, inicio, cnae, uf, municipio):
    linha = [""] * 30
    linha[:6] = [basico, ordem, dv, "1", fantasia, situacao]
    linha[10], linha[11], linha[19], linha[20] = inicio, cnae, uf, municipio
    return linha


@pytest.fixture
def rfb_falsa(tmp_path, monkeypatch):
    """Troca o download por zips pequenos: 2 CNPJs do CE (um MEI, um fora do Simples) e 1 de SP."""
    origem = tmp_path / "origem"
    origem.mkdir()
    _zip(origem / "Municipios.zip", [["1389", "FORTALEZA"], ["1111", "SAO PAULO"]])
    _zip(origem / "Naturezas.zip", [["2062", "Sociedade Empresária Limitada"], ["2135", "Empresário Individual"]])
    _zip(origem / "Estabelecimentos0.zip", [
        _estabelecimento("11111111", "0001", "11", "LOJA DO ZE", "02", "20150310", "4761003", "CE", "1389"),
        _estabelecimento("22222222", "0001", "22", "", "08", "00000000", "4120400", "CE", "1389"),
        _estabelecimento("33333333", "0001", "33", "FORA", "02", "20100101", "4120400", "SP", "1111"),
    ])
    _zip(origem / "Empresas0.zip", [
        ["11111111", "ZE COMERCIO ME", "2135", "50", "0", "01", ""],
        ["22222222", "CONSTRUTORA LTDA", "2062", "49", "0", "05", ""],
        ["33333333", "EMPRESA SP", "2062", "49", "0", "05", ""],
    ])
    _zip(origem / "Simples.zip", [["11111111", "S", "20150310", "", "S", "20150310", ""]])
    for i in range(10):
        for nome in (f"Estabelecimentos{i}.zip", f"Empresas{i}.zip"):
            if not (origem / nome).exists():
                _zip(origem / nome, [])

    def baixar(mes, nome, pasta):
        shutil.copy(origem / nome, pasta)
        return type(origem)(pasta) / nome

    monkeypatch.setattr(cnpj_local, "_baixar", baixar)


@pytest.fixture
def base_vazia(banco):
    with banco.begin() as conexao:
        conexao.execute(text("TRUNCATE cnpj_rfb"))


def test_importa_so_a_uf_pedida_com_os_campos_no_formato_do_opencnpj(rfb_falsa, base_vazia):
    assert cnpj_local.importar("2026-10", ("ce",)) == 2

    locais = cnpj_local.buscar_empresas_locais(["11111111000111", "22222222000122", "33333333000133"])

    assert set(locais) == {"11111111000111", "22222222000122"}        # SP ficou de fora
    assert locais["11111111000111"] == {
        "cnpj": "11111111000111", "razao_social": "ZE COMERCIO ME", "nome_fantasia": "LOJA DO ZE",
        "situacao_cadastral": "ATIVA", "municipio": "FORTALEZA", "uf": "CE",
        "natureza_juridica": "Empresário Individual", "cnae_principal": "4761003", "porte_empresa": "01",
        "data_inicio_atividade": "2015-03-10", "opcao_simples": "S", "opcao_mei": "S",
        "referencia_base_cadastral": "2026-10",
    }
    baixada = locais["22222222000122"]
    assert baixada["situacao_cadastral"] == "BAIXADA"
    assert baixada["data_inicio_atividade"] is None                   # '00000000'
    assert (baixada["opcao_simples"], baixada["opcao_mei"]) == ("N", "N")   # fora do arquivo do Simples


def test_reimportar_substitui_a_base_em_vez_de_acumular(rfb_falsa, base_vazia):
    cnpj_local.importar("2026-10", ("CE",))
    assert cnpj_local.importar("2026-10", ("SP",)) == 1
    assert set(cnpj_local.buscar_empresas_locais(["11111111000111", "33333333000133"])) == {"33333333000133"}


def test_sem_tabela_a_consulta_devolve_vazio_e_nao_quebra(monkeypatch):
    from app.database import db

    class EngineQuebrado:
        def connect(self):
            raise RuntimeError("sem banco")

    monkeypatch.setattr(db, "engine_leitura", EngineQuebrado())
    assert cnpj_local.buscar_empresas_locais(["11111111000111"]) == {}


def test_ingestao_usa_a_base_local_e_so_consulta_o_opencnpj_para_o_resto(rfb_falsa, base_vazia, monkeypatch):
    cnpj_local.importar("2026-10", ("CE",))
    chamados = []

    def opencnpj(cnpj, detalhar=False, *, sessao=None):
        chamados.append(cnpj)
        return {"cnpj": cnpj, "status": "sucesso", "dados": {"cnpj": cnpj, "razao_social": "DE FORA"}, "erro": None}

    monkeypatch.setattr(ingestao, "buscar_empresa_opencnpj", opencnpj)

    resultado = ingestao._buscar_empresas(["11111111000111", "99999999000199"], workers=1)

    assert chamados == ["99999999000199"]
    local, _ = resultado["11111111000111"]
    assert (local["status"], local["fonte"]) == ("sucesso", "rfb_local:2026-10")
    assert local["dados"]["razao_social"] == "ZE COMERCIO ME"
    assert resultado["99999999000199"][0]["dados"]["razao_social"] == "DE FORA"


def test_cadastro_local_passa_pela_limpeza_e_vira_mpe(rfb_falsa, base_vazia):
    from app.limpeza.limpar_empresas import limpar_empresa

    cnpj_local.importar("2026-10", ("CE",))
    dados = cnpj_local.buscar_empresas_locais(["11111111000111", "22222222000122"])

    mei = limpar_empresa({**dados["11111111000111"], "status_consulta": "sucesso"})
    demais = limpar_empresa({**dados["22222222000122"], "status_consulta": "sucesso"})

    assert (mei["porte_empresa"], mei["classificacao_mpe"], mei["opcao_mei"]) == ("ME", "MPE", True)
    assert mei["data_inicio_atividade"] == date(2015, 3, 10)
    assert mei["codigo_ibge"] is not None                            # FORTALEZA resolvido pelo nome
    assert (demais["porte_empresa"], demais["classificacao_mpe"]) == ("DEMAIS", "OUTROS")
