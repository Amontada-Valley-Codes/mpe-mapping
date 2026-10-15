import logging
from dados.database.get_db import get_empresas, get_itens_licitacao

# Configuração do logger
logging.basicConfig(
    filename="logs.txt",        # arquivo onde os logs serão salvos
    level=logging.INFO,         # nível mínimo de log
    format="%(asctime)s - %(levelname)s - %(message)s"
)

def hello():
    print("KPI rodando com sucesso!")
    logging.info("KPI iniciado com sucesso.")

    # tenta carregar empresas
    try:
        empresas = get_empresas()
        print("Empresas:")
        print(empresas.head())
        logging.info("Tabela 'empresas' carregada com sucesso.")
    except Exception as e:
        print("Erro ao carregar empresas:", e)
        logging.error(f"Erro ao carregar empresas: {e}")

    # tenta carregar itens de licitação
    try:
        itens = get_itens_licitacao()
        print("\nItens de Licitação:")
        print(itens.head())
        logging.info("Tabela 'itens_licitacao' carregada com sucesso.")
    except Exception as e:
        print("Erro ao carregar itens de licitação:", e)
        logging.error(f"Erro ao carregar itens de licitação: {e}")

if __name__ == "__main__":
    hello()

from dados.database.db import init_db

init_db()
