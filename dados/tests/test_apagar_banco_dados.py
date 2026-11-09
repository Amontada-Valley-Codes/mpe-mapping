"""POST /apagar-banco-dados: sem banco real, engine é substituído por um dublê."""
import contextlib
from types import SimpleNamespace

import pytest
from fastapi import HTTPException

from app.routes import referencias
from app.routes.referencias import ApagarBancoDadosRequest, apagar_banco_dados

SENHA_FORTE = "a" * 32


class FalsaConexao:
    def __init__(self, tabelas):
        self.tabelas = tabelas
        self.comandos_executados = []

    def execute(self, instrucao, *args, **kwargs):
        texto = str(instrucao)
        self.comandos_executados.append(texto)
        if "pg_tables" in texto:
            return self
        return self

    def scalars(self):
        return self

    def all(self):
        return self.tabelas


class FalsoEngine:
    def __init__(self, tabelas):
        self.conexao = FalsaConexao(tabelas)

    @contextlib.contextmanager
    def begin(self):
        yield self.conexao


class AutomaticaFalsa:
    def __init__(self):
        self.reiniciada = False

    def reiniciar_agora(self):
        self.reiniciada = True


def requisicao_falsa(**estado):
    """Fake de Request só com o que a rota usa: request.app.state.<atributo>."""
    return SimpleNamespace(app=SimpleNamespace(state=SimpleNamespace(**estado)))


@pytest.fixture(autouse=True)
def sem_senha_vazando_de_outros_testes(monkeypatch):
    monkeypatch.delenv("DADOS_RESET_BANCO_SENHA", raising=False)


def test_recusa_com_503_quando_senha_nao_configurada():
    with pytest.raises(HTTPException) as excecao:
        apagar_banco_dados(ApagarBancoDadosRequest(senha="qualquer-coisa"), requisicao_falsa())
    assert excecao.value.status_code == 503


def test_recusa_com_401_quando_a_senha_esta_errada(monkeypatch):
    monkeypatch.setenv("DADOS_RESET_BANCO_SENHA", SENHA_FORTE)
    falso_engine = FalsoEngine([])
    monkeypatch.setattr(referencias, "engine", falso_engine)

    with pytest.raises(HTTPException) as excecao:
        apagar_banco_dados(ApagarBancoDadosRequest(senha="senha-errada"), requisicao_falsa())
    assert excecao.value.status_code == 401
    assert falso_engine.conexao.comandos_executados == []


def test_apaga_todas_as_tabelas_quando_a_senha_esta_correta(monkeypatch):
    monkeypatch.setenv("DADOS_RESET_BANCO_SENHA", SENHA_FORTE)
    falso_engine = FalsoEngine(["empresas", "licitacoes_pncp"])
    monkeypatch.setattr(referencias, "engine", falso_engine)

    resultado = apagar_banco_dados(ApagarBancoDadosRequest(senha=SENHA_FORTE), requisicao_falsa())

    assert resultado["tabelas_apagadas"] == 2
    assert any(
        'TRUNCATE TABLE "empresas", "licitacoes_pncp" RESTART IDENTITY CASCADE' in comando
        for comando in falso_engine.conexao.comandos_executados
    )


def test_nao_falha_quando_o_banco_nao_tem_tabelas(monkeypatch):
    monkeypatch.setenv("DADOS_RESET_BANCO_SENHA", SENHA_FORTE)
    falso_engine = FalsoEngine([])
    monkeypatch.setattr(referencias, "engine", falso_engine)

    resultado = apagar_banco_dados(ApagarBancoDadosRequest(senha=SENHA_FORTE), requisicao_falsa())

    assert resultado["tabelas_apagadas"] == 0
    assert falso_engine.conexao.comandos_executados == ["SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> 'alembic_version'"]


def test_reinicia_as_ingestoes_automaticas_ligadas(monkeypatch):
    monkeypatch.setenv("DADOS_RESET_BANCO_SENHA", SENHA_FORTE)
    monkeypatch.setattr(referencias, "engine", FalsoEngine([]))
    tce, pncp = AutomaticaFalsa(), AutomaticaFalsa()

    resultado = apagar_banco_dados(
        ApagarBancoDadosRequest(senha=SENHA_FORTE),
        requisicao_falsa(ingestao_automatica=tce, ingestao_automatica_pncp=pncp),
    )

    assert tce.reiniciada and pncp.reiniciada
    assert sorted(resultado["automacoes_reiniciadas"]) == ["pncp", "tce"]


def test_nao_falha_quando_nenhuma_automatica_esta_ligada(monkeypatch):
    monkeypatch.setenv("DADOS_RESET_BANCO_SENHA", SENHA_FORTE)
    monkeypatch.setattr(referencias, "engine", FalsoEngine([]))

    resultado = apagar_banco_dados(ApagarBancoDadosRequest(senha=SENHA_FORTE), requisicao_falsa())

    assert resultado["automacoes_reiniciadas"] == []
