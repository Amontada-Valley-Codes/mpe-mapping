"""
Testes de banco (marcados com `banco`) precisam de um Postgres descartável em
TEST_DATABASE_URL; sem ela, são pulados. O schema public desse banco é APAGADO a
cada sessão. Os testes da limpeza e do contrato dos gráficos rodam sem banco.

    cd dados && TEST_DATABASE_URL=postgresql://usuario@localhost:5432/mpe_teste .venv/bin/python -m pytest tests -q
"""
import os

import pytest

URL_TESTE = os.getenv("TEST_DATABASE_URL")
if URL_TESTE:
    # db.py lê DADOS_DATABASE_URL na importação: aponta para o banco de teste antes de tudo.
    os.environ["DADOS_DATABASE_URL"] = URL_TESTE
    os.environ.pop("DADOS_DATABASE_URL_LEITURA", None)
    os.environ["DADOS_ENV_FILE"] = os.devnull


def pytest_configure(config):
    config.addinivalue_line("markers", "banco: precisa de um Postgres descartável em TEST_DATABASE_URL")
    config.addinivalue_line("markers", "rede: consulta o TCE-CE e o OpenCNPJ ao vivo (lento); rode com RODAR_REDE=1")


def pytest_collection_modifyitems(config, items):
    sem_banco = pytest.mark.skip(reason="TEST_DATABASE_URL não definida")
    sem_rede = pytest.mark.skip(reason="teste de rede: rode com RODAR_REDE=1")
    for item in items:
        if item.get_closest_marker("banco") and not URL_TESTE:
            item.add_marker(sem_banco)
        if item.get_closest_marker("rede") and not os.getenv("RODAR_REDE"):
            item.add_marker(sem_rede)


def recriar_schema():
    from sqlalchemy import text

    from app.database.db import engine

    engine.dispose()
    with engine.begin() as conexao:
        conexao.execute(text("DROP SCHEMA public CASCADE"))
        conexao.execute(text("CREATE SCHEMA public"))


TABELAS_DE_DADOS = (
    "estornos", "pagamentos", "empenhos", "unidades_orcamentarias", "orgaos",
    "pendencias_cadastrais", "relatorios_limpeza", "controle_ingestao",
    "itens_licitacao", "dotacoes", "empresas", "licitacoes_pncp",
)


@pytest.fixture(scope="session")
def banco_migrado():
    from app.database.migrar import atualizar_banco

    recriar_schema()
    atualizar_banco()
    return True


@pytest.fixture
def banco(banco_migrado):
    """Banco com as migrações aplicadas e as tabelas de dados vazias."""
    from sqlalchemy import text

    from app.database.db import engine

    with engine.begin() as conexao:
        conexao.execute(text(f"TRUNCATE {', '.join(TABELAS_DE_DADOS)} RESTART IDENTITY CASCADE"))
        conexao.execute(text("REFRESH MATERIALIZED VIEW mv_despesa_mensal"))
        conexao.execute(text("REFRESH MATERIALIZED VIEW mv_fornecedor_ano"))
    return engine


# ---------------------------------------------------------------------------
# Fixture anonimizada: o retorno de buscar_dados (ingestão) para Acaraú (004).
# CNPJs e nomes são inventados; os campos e formatos são os reais (exercício
# 202500, unidade "01  ", datas ISO, valores float, porte em texto ou código).
# ---------------------------------------------------------------------------

ME_LOCAL = "11111111000191"      # ME em Acaraú (origem LOCAL)
EPP_CE = "22222222000191"        # EPP em Fortaleza
DEMAIS_SP = "33333333000191"     # Demais em São Paulo; cadastro baixado
PENDENTE = "44444444000191"      # consulta ao OpenCNPJ sem sucesso
MEI_CE = "55555555000191"        # MEI em Sobral (porte pelo código 01); aberta depois do empenho
DEMAIS_CE = "66666666000191"     # Demais em Fortaleza

# Total pago líquido da fixture: R$ 178.100,00 (MPE R$ 108.000,00; estornado R$ 300,00).
TOTAL_LIQUIDO = "178100.00"


def dados_brutos_exemplo() -> dict:
    def empresa(cnpj, razao, porte, municipio, uf, simples="N", mei="N", cnae="4761003",
                inicio="2015-03-10", situacao="Ativa", status="sucesso", erro=None):
        base = {"cnpj": cnpj, "status_consulta": status, "erro_consulta": erro,
                "consultado_em": "2026-10-01T10:00:00-03:00", "fonte_cadastral": "https://api.opencnpj.org",
                "indices_empenhos": [0], "referencia_base_cadastral": None, "porte_empresa": None}
        if status == "sucesso":
            base.update(razao_social=razao, nome_fantasia="", situacao_cadastral=situacao, municipio=municipio, uf=uf,
                        natureza_juridica="Sociedade Empresária Limitada", cnae_principal=cnae, porte_empresa=porte,
                        opcao_simples=simples, opcao_mei=mei, data_inicio_atividade=inicio)
        return base

    def empenho(numero, cnpj, natureza, valor, emissao, ref, exercicio=202500, orgao="02", funcao="04"):
        return {"codigo_municipio": "004", "exercicio_orcamento": exercicio, "codigo_orgao": orgao,
                "codigo_unidade_orcamentaria": "01  ", "data_emissao_empenho": f"{emissao}T00:00:00",
                "numero_empenho": numero, "data_referencia_doc": ref, "codigo_funcao": funcao,
                "codigo_subfuncao": "122", "codigo_fonte": "500000000", "codigo_elemento_despesa": natureza,
                "numero_documento_negociante": cnpj, "codigo_tipo_negociante": "1",
                "nome_negociante": "NOME  DO CREDOR", "valor_empenhado": valor}

    def pagamento(numero_empenho, emissao, nota, valor, data, ref, estado=0, exercicio=202500, orgao="02"):
        return {"codigo_municipio": "004", "exercicio_orcamento": exercicio, "codigo_orgao": orgao,
                "codigo_unidade_orcamentaria": "01  ", "data_emissao_empenho": f"{emissao}T00:00:00",
                "numero_empenho": numero_empenho, "numero_sub_empenho": "001", "numero_nota_pagamento": nota,
                "data_referencia_doc": ref, "data_nota_pagamento": f"{data}T00:00:00", "valor_nota_pagamento": valor,
                "valor_empenhado_a_pagar": 999999.99, "estado_de_estornado": estado}

    def orgao(codigo, nome, exercicio=202500):
        return {"codigo_municipio": "004", "exercicio_orcamento": exercicio, "codigo_orgao": codigo,
                "nome_orgao": nome, "codigo_tipo_unidade": "01"}

    def unidade(codigo, nome, exercicio=202500):
        return {"codigo_municipio": "004", "exercicio_orcamento": exercicio, "codigo_orgao": codigo,
                "codigo_unidade_orcamentaria": "01  ", "nome_unidade": nome}

    return {
        "empresas": [
            empresa(ME_LOCAL, "PAPELARIA LOCAL LTDA", "Microempresa (ME)", "ACARAU", "CE", simples="S"),
            empresa(EPP_CE, "CONSTRUTORA FORTALEZA EPP", "Empresa de Pequeno Porte (EPP)", "FORTALEZA", "CE", cnae="4120400"),
            empresa(DEMAIS_SP, "GRANDE COMERCIO SA", "Demais", "SAO PAULO", "SP", situacao="Baixada", cnae="4639701"),
            empresa(PENDENTE, None, None, None, None, status="timeout", erro="tempo esgotado"),
            empresa(MEI_CE, "MEI DE SOBRAL", "01", "SOBRAL", "CE", mei="S", inicio="2025-03-01", cnae="4781400"),
            empresa(DEMAIS_CE, "DISTRIBUIDORA CEARA LTDA", "Demais", "FORTALEZA", "CE", cnae="4639701"),
        ],
        "pendencias": [{"cnpj": PENDENTE, "motivo": "consulta_cadastral_sem_sucesso", "status_consulta": "timeout"}],
        "orgaos": [orgao("02", "Gabinete da Prefeita"), orgao("05", "Secretaria de Educação"), orgao("02", "Gabinete da Prefeita", 202600)],
        "unidades_orcamentarias": [unidade("02", "Gabinete"), unidade("05", "Escolas"), unidade("02", "Gabinete", 202600)],
        "empenhos": [
            empenho("0001", ME_LOCAL, "33903000", 1000.00, "2025-01-05", 202501),
            empenho("0002", EPP_CE, "44905100", 100000.00, "2025-01-10", 202501, orgao="05", funcao="12"),
            empenho("0003", DEMAIS_SP, "33903900", 20000.00, "2025-01-12", 202501),
            empenho("0004", PENDENTE, "33903600", 300.00, "2025-02-01", 202502),   # elemento 36: fora das 7 (OUTRA)
            empenho("0005", MEI_CE, "33903200", 5000.00, "2025-02-03", 202502, orgao="05", funcao="10"),
            empenho("0006", DEMAIS_CE, "33903900", 50000.00, "2025-01-20", 202501, orgao="05", funcao="12"),
            empenho("0007", ME_LOCAL, "33903000", 2000.00, "2026-01-10", 202601, exercicio=202600),
            empenho("0008", DEMAIS_CE, "33903000", 100.00, "2025-03-10", 202503),
        ],
        "pagamentos": [
            pagamento("0001", "2025-01-05", "10", 600.00, "2025-01-15", 202501),
            pagamento("0001", "2025-01-05", "11", 400.00, "2025-01-25", 202501),
            pagamento("0002", "2025-01-10", "12", 60000.00, "2025-02-10", 202502, orgao="05"),
            pagamento("0002", "2025-01-10", "13", 30000.00, "2025-03-10", 202503, orgao="05"),
            pagamento("0003", "2025-01-12", "14", 20000.00, "2025-01-20", 202501),
            pagamento("0004", "2025-02-01", "15", 300.00, "2025-02-15", 202502, estado=1),
            pagamento("0005", "2025-02-03", "16", 5000.00, "2025-03-20", 202503, orgao="05"),
            pagamento("0006", "2025-01-20", "17", 50000.00, "2025-12-20", 202512, orgao="05"),
            pagamento("0002", "2025-01-10", "18", 10000.00, "2026-01-15", 202601, orgao="05"),   # restos a pagar
            pagamento("0007", "2026-01-10", "19", 2000.00, "2026-01-20", 202601, exercicio=202600),
            pagamento("0008", "2025-03-10", "20", 100.00, "2025-03-05", 202503),                 # prazo negativo
        ],
        "estornos": [{
            "codigo_municipio": "004", "exercicio_orcamento": 202500, "codigo_orgao": "02",
            "codigo_unidade_orcamentaria": "01  ", "data_emissao_empenho": "2025-02-01T00:00:00",
            "numero_nota_empenho": "0004", "numero_sub_empenho_nota_pagamento": "001", "numero_nota_pagamento": "15",
            "data_estorno_pagamento": "2025-02-28T00:00:00", "data_referencia_doc": 202502,
            "justificativa_estorno": "erro de valor"}],
    }


def carregar_exemplo(brutos: dict | None = None, municipio: str = "004", ano: int = 2025, mes: int = 1):
    """Roda o pipeline completo (limpeza + banco) sobre a fixture e atualiza os agregados."""
    from datetime import date

    from app.database.views import atualizar_agregados
    from app.limpeza.dependencias import executar_pipeline
    from app.utils.controle_ingestao import iniciar_controle

    iniciar_controle(municipio, ano, mes, date(ano, mes, 1), date(ano, mes, 28), True)
    resultado = executar_pipeline(
        brutos or dados_brutos_exemplo(),
        controle={"codigo_municipio": municipio, "ano": ano, "mes": mes, "status": "concluido"},
    )
    atualizar_agregados()
    return resultado


@pytest.fixture(scope="module")
def base_exemplo(banco_migrado):
    """Banco com a fixture carregada pelo pipeline real (uma vez por arquivo de teste)."""
    from sqlalchemy import text

    from app.database.db import engine

    with engine.begin() as conexao:
        conexao.execute(text(f"TRUNCATE {', '.join(TABELAS_DE_DADOS)} RESTART IDENTITY CASCADE"))
    resultado = carregar_exemplo()
    assert resultado["gravado"] is not None, resultado["relatorio"]["bloqueios"]
    return resultado
