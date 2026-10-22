#Execute: python resposta_ingestao_att.py

import json
from app.ingestion.ingestao import buscar_dados

# Altere estes valores para testar outro município ou período.
CODIGO_MUNICIPIO = "004"
DATA_INICIO = "20250101"
DATA_FIM = "20251231"


def main():
    print(f"Município TCE: {CODIGO_MUNICIPIO}")
    print(f"Autuação dos processos: {DATA_INICIO} até {DATA_FIM}")
    print("A consulta pode demorar: cada CNPJ é consultado no OpenCNPJ.\n")

    try:
        dados = buscar_dados(CODIGO_MUNICIPIO, DATA_INICIO, DATA_FIM)
    except Exception as erro:
        print(f"\nA coleta não foi concluída: {type(erro).__name__}: {erro}")
        print("Nenhum novo resultado foi salvo. Confira a conexão e tente novamente.")
        raise SystemExit(1) from erro

    print("\nRESUMO")
    for nome, valor in dados["resumo"].items():
        print(f"{nome}: {valor}")

    print("\nEMPRESAS VENCEDORAS/FORNECEDORAS IDENTIFICADAS NOS ITENS")
    for numero, empresa in enumerate(dados["empresas"], start=1):
        print(f"\n{numero}. CNPJ: {empresa['cnpj']}")
        print(f"Razão social: {empresa.get('razao_social') or 'Não disponível'}")
        print(f"Porte: {empresa.get('porte_empresa') or 'Não disponível'}")
        print(f"Consulta: {empresa['status_consulta']}")
        print(f"Quantidade de itens: {len(empresa['indices_itens'])}")
        if empresa.get("erro_consulta"):
            print(f"Motivo da pendência: {empresa['erro_consulta']}")

    print("\nEXEMPLO DE ITEM (primeiro registro)")
    print(json.dumps(dados['itens'][:1], ensure_ascii=False, indent=2))
    print("\nEXEMPLO DE DOTAÇÃO (primeiro registro)")
    print(json.dumps(dados['dotacoes'][:1], ensure_ascii=False, indent=2))
    print("\nPENDÊNCIAS NOS ITENS")
    print(json.dumps(dados['pendencias'], ensure_ascii=False, indent=2))



if __name__ == "__main__":
    main()
