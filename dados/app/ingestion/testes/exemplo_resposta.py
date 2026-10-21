"""
Exemplo de consulta ao PNCP mostrando a resposta completa de cada licitação.

Rodar (a partir da pasta 'dados'):
    python -m ingestion.testes.exemplo_resposta
"""
import json
import logging

from app.ingestion.pncp import consultar_licitacoes_pncp, ErroConsultaPNCP

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")

try:
    licitacoes = consultar_licitacoes_pncp(
        data_inicial="01/01/2026",
        data_final="20/09/2026",
        modalidade=6,
        uf="CE",
        codigo_municipio_ibge="2300754",  # Amontada
        limite_paginas=1,
    )

    print(f"\n{len(licitacoes)} licitações encontradas.\n")

    if licitacoes:
        print("=== Exemplo: resposta completa da primeira licitação ===\n")
        print(json.dumps(licitacoes[0], indent=2, ensure_ascii=False))

        print("\n=== Resumo de cada licitação (campos mais usados) ===\n")
        for licitacao in licitacoes:
            orgao = licitacao.get("orgaoEntidade", {})
            unidade = licitacao.get("unidadeOrgao", {})

            print(f"Número de controle : {licitacao.get('numeroControlePNCP')}")
            print(f"Objeto             : {licitacao.get('objetoCompra')}")
            print(f"Órgão              : {orgao.get('razaoSocial')} (CNPJ {orgao.get('cnpj')})")
            print(f"Município/UF       : {unidade.get('municipioNome')}/{unidade.get('ufSigla')}")
            print(f"Modalidade         : {licitacao.get('modalidadeNome')}")
            print(f"Valor estimado     : {licitacao.get('valorTotalEstimado')}")
            print(f"Abertura proposta  : {licitacao.get('dataAberturaProposta')}")
            print(f"Encerramento       : {licitacao.get('dataEncerramentoProposta')}")
            print(f"Situação           : {licitacao.get('situacaoCompraNome')}")
            print("-" * 80)

except ErroConsultaPNCP as erro:
    print(f"Falhou: {erro}")