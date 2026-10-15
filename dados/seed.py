import datetime
from dados.database.db import SessionLocal, init_db
from dados.models.model import ItemLicitacao, Empresa

def popular_banco():
    # garante que as tabelas existem
    init_db()

    db = SessionLocal()

    # cria uma empresa de teste
    empresa = Empresa(
        cnpj="12345678000199",
        municipio="Amontada"
    )
    db.add(empresa)

    # cria um item de licitação de teste
    item = ItemLicitacao(
        id_item=1,  # chave primária obrigatória
        codigo_municipio="12345",
        numero_licitacao="LIC001",
        numero_sequencial_item=1,
        data_licitacao=datetime.date(2026, 10, 15),
        descricao_item="Cadeira escolar",
        unidade_medida="unidade",
        quantidade=100,
        valor_unitario=50.0,
        valor_vencedor=5000.0,
        cnpj_vencedor="12345678000199",
        tem_empresa_vinculada=True,
        tem_dotacao_vinculada=False
    )
    db.add(item)

    db.commit()
    db.close()
    print("Banco populado com dados de teste!")

if __name__ == "__main__":
    popular_banco()
