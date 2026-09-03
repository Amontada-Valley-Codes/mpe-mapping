"""
Orquestrador do pipeline de limpeza (dependencias.py).

Chama, em ordem:
    1. Busca dados reais da ingestão (buscar_dados, da colega)
    2. Analisa a estrutura recebida
    3. Limpa itens
    4. Limpa dotações (+ classifica as 7 despesas)
    5. Limpa empresas (+ classifica MPE)
    6. Valida relacionamentos
    7. Prepara os dados finais pro Supabase
    8. Gera o relatório de validação final

Rodar com:
    python -m limpeza.dependencias
"""

from ingestion.ingestao import buscar_dados

from limpeza.analise_ingestao import analisar_campos, CAMPOS_ITENS
from limpeza.limpar_itens import limpar_itens
from limpeza.limpar_dotacoes import limpar_dotacoes_com_diagnostico
from limpeza.limpar_empresas import limpar_empresas
from limpeza.relacionamentos import validar_relacionamentos
from limpeza.preparar_banco import preparar_dados_para_banco
from limpeza.validar_final import validar_dados_finais, imprimir_relatorio


# Parâmetros da busca. Ajuste aqui conforme o período/município que
# você precisa processar.
CODIGO_MUNICIPIO = "010"
DATA_INICIO = "2026-01-01"
DATA_FIM = "2026-01-31"


def executar_pipeline():
    """Executa o pipeline completo, da ingestão real até o relatório final."""

    print("Buscando dados reais da ingestão...")
    dados_brutos = buscar_dados(
        codigo_municipio=CODIGO_MUNICIPIO,
        data_inicio=DATA_INICIO,
        data_fim=DATA_FIM,
    )

    itens_brutos = dados_brutos["itens"]
    dotacoes_brutas = dados_brutos["dotacoes"]
    empresas_brutas = dados_brutos["empresas"]

    print(
        f"Recebido: {len(itens_brutos)} itens, "
        f"{len(dotacoes_brutas)} dotações, "
        f"{len(empresas_brutas)} empresas."
    )

    # Passo 1: análise de campos (valida contra o 1º item real, se existir)
    if itens_brutos:
        analise = analisar_campos(itens_brutos[0], CAMPOS_ITENS["uteis"])
        if analise["campos_faltando"]:
            print(f"AVISO: campos esperados não vieram: {analise['campos_faltando']}")

    # Passos 2-4: limpeza de cada dataset
    print("Limpando itens...")
    itens_limpos = limpar_itens(itens_brutos)

    print("Limpando dotações...")
    dotacoes_limpas, motivos_descarte_dotacoes = limpar_dotacoes_com_diagnostico(dotacoes_brutas)

    if motivos_descarte_dotacoes:
        print(f"\n{len(motivos_descarte_dotacoes)} dotação(ões) descartada(s):")
        for entrada in motivos_descarte_dotacoes:
            numero_licitacao = entrada["dotacao"].get("numero_licitacao")
            print(f"  - licitação {numero_licitacao}: {entrada['motivo']}")
        print()

    print("Limpando empresas...")
    empresas_limpas = limpar_empresas(empresas_brutas)

    # Passo 5: relacionamentos
    print("Validando relacionamentos...")
    relacionamentos = validar_relacionamentos(itens_limpos, dotacoes_limpas, empresas_limpas)
    itens_validados = relacionamentos["itens_validados"]

    if relacionamentos["itens_sem_dotacao"]:
        print(f"AVISO: {len(relacionamentos['itens_sem_dotacao'])} item(ns) sem dotação vinculada.")
    if relacionamentos["itens_sem_empresa"]:
        print(f"AVISO: {len(relacionamentos['itens_sem_empresa'])} item(ns) sem empresa vinculada.")
    if relacionamentos["dotacoes_sem_item"]:
        print(f"AVISO: {len(relacionamentos['dotacoes_sem_item'])} dotação(ões) sem item correspondente.")

    # Passo 6: preparação final pro banco
    print("Preparando dados para o banco...")
    dados_para_banco = preparar_dados_para_banco(itens_validados, dotacoes_limpas, empresas_limpas)

    # Passo 7: relatório de validação final
    relatorio = validar_dados_finais(
        itens_brutos,
        itens_limpos,
        dotacoes_brutas,
        dotacoes_limpas,
        empresas_brutas,
        empresas_limpas,
    )

    imprimir_relatorio(relatorio)

    return dados_para_banco, relatorio


if __name__ == "__main__":
    dados_para_banco, relatorio = executar_pipeline()

    if relatorio["pronto_para_persistencia"]:
        print("\nDados prontos! Próximo passo seria enviar `dados_para_banco` ao Supabase.")
    else:
        print("\nAtenção: algum dataset ficou vazio após a limpeza. Revise antes de persistir.")