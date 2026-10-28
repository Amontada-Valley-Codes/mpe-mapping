"""Migrações, carga transacional, views e camada de consulta da nova ingestão."""
from copy import deepcopy
from datetime import date, datetime, timezone
from decimal import Decimal

import pytest
from sqlalchemy import inspect, text
from sqlalchemy.exc import IntegrityError

pytestmark = pytest.mark.banco

MUNICIPIO = "004"  # Acaraú, IBGE 2300200


def lote_exemplo():
    """Um mês (01/2025) no formato que a limpeza entrega ao banco."""
    empresas = [
        {"cnpj": "11111111000111", "razao_social": "Papelaria Local", "porte_empresa": "ME",
         "classificacao_mpe": "MPE", "municipio": "ACARAU", "uf": "CE", "codigo_ibge": "2300200",
         "cnae_principal": "4761-0/03", "status_consulta": "sucesso",
         "consultado_em": datetime(2026, 10, 1, tzinfo=timezone.utc)},
        {"cnpj": "22222222000122", "razao_social": "Construtora Fortaleza", "porte_empresa": "DEMAIS",
         "classificacao_mpe": "OUTROS", "municipio": "FORTALEZA", "uf": "CE", "codigo_ibge": "2304400",
         "cnae_principal": "4120400", "status_consulta": "sucesso"},
        {"cnpj": "33333333000133", "razao_social": None, "porte_empresa": None,
         "classificacao_mpe": "NÃO INFORMADO", "status_consulta": "timeout"},
    ]
    orgaos = [{"codigo_municipio": MUNICIPIO, "exercicio_orcamento": 2025, "codigo_orgao": "02",
               "nome_orgao": "Secretaria de Educação", "codigo_tipo_unidade": "01"}]
    unidades = [{"codigo_municipio": MUNICIPIO, "exercicio_orcamento": 2025, "codigo_orgao": "02",
                 "codigo_unidade_orcamentaria": "01", "nome_unidade": "Gabinete"}]

    def empenho(id_, numero, cnpj, natureza, valor, emissao=date(2025, 1, 5)):
        return {"id_empenho": id_, "codigo_municipio": MUNICIPIO, "exercicio_orcamento": 2025,
                "codigo_orgao": "02", "codigo_unidade_orcamentaria": "01",
                "data_emissao_empenho": emissao, "numero_empenho": numero,
                "data_referencia_doc": "202501", "cnpj": cnpj, "nome_negociante": None,
                "codigo_natureza": natureza, "elemento": natureza[4:6], "valor_empenhado": Decimal(valor)}

    empenhos = [
        empenho("e1", "0001", "11111111000111", "33903000", "1000.00"),
        empenho("e2", "0002", "22222222000122", "44905100", "5000.00"),
        empenho("e3", "0003", "33333333000133", "33903600", "300.00"),  # elemento 36: OUTRA
    ]

    def pagamento(id_, id_empenho, nota, valor, dia, estornado=False, ref="202501"):
        return {"id_pagamento": id_, "id_empenho": id_empenho, "codigo_municipio": MUNICIPIO,
                "numero_sub_empenho": "1", "numero_nota_pagamento": nota, "data_referencia_doc": ref,
                "data_nota_pagamento": date(2025, 1, dia), "valor_pago": Decimal(valor),
                "estornado": estornado}

    pagamentos = [
        pagamento("p1", "e1", "10", "600.00", 15),
        pagamento("p2", "e1", "11", "400.00", 25),
        pagamento("p3", "e2", "12", "5000.00", 20),
        pagamento("p4", "e3", "13", "300.00", 30, estornado=True),
    ]
    estornos = [{"id_estorno": "s1", "id_pagamento": "p4", "codigo_municipio": MUNICIPIO,
                 "data_referencia_doc": "202501", "data_estorno_pagamento": date(2025, 1, 31),
                 "justificativa": "erro de valor"}]
    pendencias = [{"cnpj": "33333333000133", "status_consulta": "timeout", "erro_consulta": "tempo esgotado"}]
    return {"empresas": empresas, "orgaos": orgaos, "unidades_orcamentarias": unidades,
            "empenhos": empenhos, "pagamentos": pagamentos, "estornos": estornos,
            "pendencias_cadastrais": pendencias}


def iniciar_mes(ano=2025, mes=1):
    from app.utils.controle_ingestao import iniciar_controle

    assert iniciar_controle(MUNICIPIO, ano, mes, date(ano, mes, 1), date(ano, mes, 28), True)
    return {"codigo_municipio": MUNICIPIO, "ano": ano, "mes": mes, "status": "concluido"}


def contar(engine, tabela):
    with engine.connect() as c:
        return c.execute(text(f"SELECT count(*) FROM {tabela}")).scalar_one()


# ---------------------------------------------------------------- migrações

def test_migracoes_sem_divergencia_com_os_models(banco):
    from alembic.autogenerate import compare_metadata
    from alembic.migration import MigrationContext

    from app.database.db import Base
    import app.models.model  # noqa: F401

    with banco.connect() as conexao:
        contexto = MigrationContext.configure(conexao, opts={"compare_type": True})
        assert compare_metadata(contexto, Base.metadata) == []


def test_referencias_carregadas(banco):
    with banco.connect() as c:
        assert c.execute(text("SELECT count(*) FROM ref_naturezas")).scalar_one() == 7
        assert c.execute(text("SELECT codigo_ibge FROM ref_municipios WHERE codigo_municipio = '004'")
                         ).scalar_one() == "2300200"
        assert c.execute(text("SELECT classificacao_mpe FROM ref_portes WHERE porte = 'EPP'")
                         ).scalar_one() == "MPE"


def test_upgrade_sobre_banco_antigo_preserva_dados_e_downgrade_volta():
    """Banco criado pelo create_all antigo (sem Alembic) recebe as migrações sem perder dados."""
    from conftest import recriar_schema

    from app.database.db import engine
    from app.database.migrar import configuracao
    from alembic import command

    recriar_schema()
    with engine.begin() as c:
        c.execute(text("CREATE TABLE empresas (cnpj VARCHAR PRIMARY KEY, razao_social VARCHAR, "
                       "nome_fantasia VARCHAR, situacao_cadastral VARCHAR, municipio VARCHAR, uf VARCHAR, "
                       "natureza_juridica VARCHAR, cnae_principal VARCHAR, porte_empresa VARCHAR, "
                       "classificacao_mpe VARCHAR)"))
        c.execute(text("CREATE TABLE controle_ingestao (id SERIAL PRIMARY KEY, codigo_municipio VARCHAR(3) "
                       "NOT NULL, ano INTEGER NOT NULL, mes INTEGER NOT NULL, data_inicio DATE NOT NULL, "
                       "data_fim DATE NOT NULL, status VARCHAR(20) NOT NULL, quantidade_empresas INTEGER "
                       "NOT NULL, quantidade_itens INTEGER NOT NULL, quantidade_dotacoes INTEGER NOT NULL, "
                       "tentativas INTEGER NOT NULL, iniciado_em TIMESTAMPTZ, finalizado_em TIMESTAMPTZ, "
                       "erro TEXT, CONSTRAINT uq_controle_ingestao_municipio_ano_mes UNIQUE "
                       "(codigo_municipio, ano, mes))"))
        c.execute(text("INSERT INTO empresas (cnpj, razao_social) VALUES ('99999999000199', 'Antiga')"))
        c.execute(text("INSERT INTO controle_ingestao (codigo_municipio, ano, mes, data_inicio, data_fim, "
                       "status, quantidade_empresas, quantidade_itens, quantidade_dotacoes, tentativas) "
                       "VALUES ('004', 2024, 1, '2024-01-01', '2024-01-31', 'concluido', 1, 2, 3, 1)"))

    command.upgrade(configuracao(), "head")
    with engine.connect() as c:
        assert c.execute(text("SELECT razao_social FROM empresas")).scalar_one() == "Antiga"
        assert c.execute(text("SELECT quantidade_pagamentos FROM controle_ingestao")).scalar_one() == 0
    assert inspect(engine).has_table("itens_licitacao")

    command.downgrade(configuracao(), "0001")
    assert not inspect(engine).has_table("empenhos")
    with engine.connect() as c:
        assert c.execute(text("SELECT count(*) FROM empresas")).scalar_one() == 1

    # Deixa o banco migrado para os outros testes.
    recriar_schema()
    command.upgrade(configuracao(), "head")


# ---------------------------------------------------------------- carga

def test_carga_grava_tudo_e_finaliza_controle(banco):
    from app.database.loader import salvar_despesas_no_banco
    from app.models.model import ControleIngestao
    from app.database.db import SessionLocal

    controle = iniciar_mes()
    resumo = salvar_despesas_no_banco(lote_exemplo(), controle=controle,
                                      relatorio={"valor_pago_liquido": Decimal("6000.00"),
                                                 "gerado_em": date(2026, 10, 25)})

    assert resumo["pagamentos"] == 4 and resumo["empenhos"] == 3
    assert contar(banco, "estornos") == 1 and contar(banco, "relatorios_limpeza") == 1
    with SessionLocal() as db:
        registro = db.query(ControleIngestao).one()
        assert registro.status == "concluido"
        assert registro.quantidade_pagamentos == 4
        assert registro.valor_pago_liquido == Decimal("6000.00")


def test_carga_repetida_e_idempotente(banco):
    from app.database.loader import salvar_despesas_no_banco

    for _ in range(2):
        salvar_despesas_no_banco(lote_exemplo(), controle=iniciar_mes())
    assert contar(banco, "pagamentos") == 4
    assert contar(banco, "empenhos") == 3
    assert contar(banco, "empresas") == 3


def test_reprocessar_mes_remove_pagamento_que_sumiu(banco):
    from app.database.loader import salvar_despesas_no_banco

    salvar_despesas_no_banco(lote_exemplo(), controle=iniciar_mes())
    novo = lote_exemplo()
    novo["pagamentos"] = [p for p in novo["pagamentos"] if p["id_pagamento"] != "p2"]
    salvar_despesas_no_banco(novo, controle=iniciar_mes())
    with banco.connect() as c:
        ids = c.execute(text("SELECT id_pagamento FROM pagamentos ORDER BY 1")).scalars().all()
    assert ids == ["p1", "p3", "p4"]


def test_outro_mes_nao_apaga_pagamentos_do_anterior(banco):
    from app.database.loader import salvar_despesas_no_banco

    salvar_despesas_no_banco(lote_exemplo(), controle=iniciar_mes())
    fevereiro = lote_exemplo()
    fevereiro["pagamentos"] = [{**fevereiro["pagamentos"][0], "id_pagamento": "p9",
                                "numero_nota_pagamento": "99", "data_referencia_doc": "202502",
                                "data_nota_pagamento": date(2025, 2, 10)}]
    fevereiro["estornos"] = []
    salvar_despesas_no_banco(fevereiro, controle=iniciar_mes(mes=2))
    assert contar(banco, "pagamentos") == 5


def test_erro_desfaz_o_mes_inteiro(banco):
    from app.database.loader import salvar_despesas_no_banco

    lote = lote_exemplo()
    lote["pagamentos"][0]["id_empenho"] = "inexistente"  # quebra a FK depois das empresas
    with pytest.raises(IntegrityError):
        salvar_despesas_no_banco(lote, controle=iniciar_mes())
    assert contar(banco, "empresas") == 0
    assert contar(banco, "empenhos") == 0


@pytest.mark.parametrize("alterar, mensagem", [
    (lambda lote: lote["empenhos"][0].update(coluna_nova=1), "colunas que a tabela não tem"),
    (lambda lote: lote["pagamentos"][0].update(valor_pago=None), "obrigatórias vazias"),
    (lambda lote: lote["pagamentos"].append({**lote["pagamentos"][0], "valor_pago": Decimal("1")}),
     "repetida com conteúdo diferente"),
    (lambda lote: lote.update(itens=[]), "Coleções desconhecidas"),
])
def test_contrato_com_a_limpeza(banco, alterar, mensagem):
    from app.database.loader import salvar_despesas_no_banco

    lote = lote_exemplo()
    alterar(lote)
    with pytest.raises(ValueError, match=mensagem):
        salvar_despesas_no_banco(lote)


def test_repeticao_identica_grava_uma_vez(banco):
    from app.database.loader import salvar_despesas_no_banco

    lote = lote_exemplo()
    lote["pagamentos"].append(deepcopy(lote["pagamentos"][0]))
    salvar_despesas_no_banco(lote)
    assert contar(banco, "pagamentos") == 4


def test_check_constraints(banco):
    from app.database.loader import salvar_despesas_no_banco

    lote = lote_exemplo()
    lote["empenhos"][0]["elemento"] = "39"  # natureza 33903000 tem elemento 30
    with pytest.raises(IntegrityError, match="ck_empenhos_elemento"):
        salvar_despesas_no_banco(lote)


def test_pendencia_resolvida_sai_da_tabela(banco):
    from app.database.loader import salvar_despesas_no_banco

    salvar_despesas_no_banco(lote_exemplo())
    assert contar(banco, "pendencias_cadastrais") == 1
    resolvido = lote_exemplo()
    resolvido["empresas"][2].update(status_consulta="sucesso", porte_empresa="EPP", classificacao_mpe="MPE")
    resolvido["pendencias_cadastrais"] = []
    salvar_despesas_no_banco(resolvido)
    assert contar(banco, "pendencias_cadastrais") == 0


def test_relatorio_de_mes_reprovado(banco):
    from app.database.loader import registrar_relatorio_limpeza
    from app.database.consultas import get_ultimos_relatorios

    registrar_relatorio_limpeza({"quantidade_pagamentos_orfaos": 2}, codigo_municipio=MUNICIPIO,
                                ano=2025, mes=1, aprovado=False)
    registrar_relatorio_limpeza({"quantidade_pagamentos_orfaos": 0}, codigo_municipio=MUNICIPIO,
                                ano=2025, mes=1, aprovado=True)
    ultimos = get_ultimos_relatorios(MUNICIPIO)
    assert len(ultimos) == 1 and bool(ultimos.loc[0, "aprovado"])
    assert contar(banco, "pagamentos") == 0


# ---------------------------------------------------------------- views e consultas

def test_vw_fato_despesa(banco):
    from app.database.loader import salvar_despesas_no_banco
    from app.database.consultas import get_fato_despesa

    salvar_despesas_no_banco(lote_exemplo(), controle=iniciar_mes())
    fato = get_fato_despesa().set_index("id_pagamento")

    assert list(fato.index) == ["p1", "p3", "p2"]  # p4 estornado fica fora
    assert fato["valor_pago"].sum() == Decimal("6000.00")
    assert fato.loc["p1", "origem"] == "LOCAL"
    assert fato.loc["p3", "origem"] == "CEARÁ"
    assert fato.loc["p1", "categoria_despesa"] == "Material de Consumo"
    assert fato.loc["p1", "prazo_pagamento_dias"] == 10
    assert fato.loc["p1", "cnae_divisao"] == "47"
    assert fato.loc["p1", "nome_orgao"] == "Secretaria de Educação"
    assert not fato["restos_a_pagar"].any()


def test_total_da_view_bate_com_o_controle(banco):
    from app.database.loader import salvar_despesas_no_banco
    from app.database.consultas import get_controle_ingestao, get_fato_despesa

    salvar_despesas_no_banco(lote_exemplo(), controle=iniciar_mes())
    controle = get_controle_ingestao(MUNICIPIO)
    assert get_fato_despesa()["valor_pago"].sum() == controle.loc[0, "valor_pago_liquido"]


def test_filtros_e_agregacao_no_banco(banco):
    from app.database.loader import salvar_despesas_no_banco
    from app.database.consultas import FiltroDespesa, get_fato_despesa, resumir_despesa

    salvar_despesas_no_banco(lote_exemplo(), controle=iniciar_mes())

    por_porte = resumir_despesa(["classificacao_mpe"]).set_index("classificacao_mpe")
    assert por_porte.loc["MPE", "valor_pago"] == Decimal("1000.00")
    assert por_porte.loc["MPE", "quantidade_pagamentos"] == 2
    assert por_porte.loc["MPE", "quantidade_empenhos"] == 1

    ate_dia_20 = FiltroDespesa(municipio="4", data_inicio="2025-01-01", data_fim="2025-01-20")
    assert sorted(get_fato_despesa(ate_dia_20)["id_pagamento"]) == ["p1", "p3"]
    assert get_fato_despesa(FiltroDespesa(elementos=["51"]))["id_pagamento"].tolist() == ["p3"]
    assert get_fato_despesa(FiltroDespesa(municipio="010")).empty

    with pytest.raises(ValueError):
        resumir_despesa(["valor_pago; DROP TABLE pagamentos"])


def test_agregados_materializados(banco):
    from app.database.loader import salvar_despesas_no_banco
    from app.database.consultas import FiltroDespesa, get_despesa_mensal, get_fornecedores_ano

    salvar_despesas_no_banco(lote_exemplo(), controle=iniciar_mes(), atualizar_views=True)

    mensal = get_despesa_mensal(FiltroDespesa(municipio=MUNICIPIO, data_inicio="2025-01-10",
                                              data_fim="2025-01-10"), por=["classificacao_mpe"])
    assert mensal["valor_pago"].sum() == Decimal("6000.00")  # grão mensal: janeiro inteiro
    fornecedores = get_fornecedores_ano(FiltroDespesa(municipio=MUNICIPIO))
    assert set(fornecedores["cnpj"]) == {"11111111000111", "22222222000122"}
