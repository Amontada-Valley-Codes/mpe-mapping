"""
Orquestrador do pipeline de limpeza (dependencias.py).

Responsabilidades:
    1. Receber os dados já obtidos pela ingestão
    2. Analisar a estrutura recebida
    3. Limpar itens
    4. Limpar dotações e classificar as despesas
    5. Limpar empresas e classificar MPE
    6. Validar relacionamentos
    7. Preparar os dados finais para o banco
    8. Gerar o relatório de validação final

A busca dos dados é responsabilidade do fluxo_service.py.

Fluxo principal:
    fluxo_service
        ↓
    buscar_dados()
        ↓
    executar_pipeline(dados_brutos)
        ↓
    salvar_no_banco()
"""


from limpeza.analise_ingestao import analisar_campos, CAMPOS_ITENS
from limpeza.limpar_itens import limpar_itens
from limpeza.limpar_dotacoes import limpar_dotacoes_com_diagnostico
from limpeza.limpar_empresas import limpar_empresas
from limpeza.relacionamentos import validar_relacionamentos
from limpeza.preparar_banco import preparar_dados_para_banco
from limpeza.validar_final import validar_dados_finais, imprimir_relatorio


def executar_pipeline(dados_brutos):
    """Executa o pipeline completo de limpeza e validação."""

    itens_brutos = dados_brutos["itens"]
    dotacoes_brutas = dados_brutos["dotacoes"]
    empresas_brutas = dados_brutos["empresas"]

    print(
        f"Recebido: {len(itens_brutos)} itens, "
        f"{len(dotacoes_brutas)} dotações, "
        f"{len(empresas_brutas)} empresas."
    )

    # Passo 1: análise dos campos
    if itens_brutos:
        analise = analisar_campos(
            itens_brutos[0],
            CAMPOS_ITENS["uteis"],
        )

        if analise["campos_faltando"]:
            print(
                f"AVISO: campos esperados não vieram: "
                f"{analise['campos_faltando']}"
            )

    # Passo 2: limpeza dos itens
    print("Limpando itens...")
    itens_limpos = limpar_itens(itens_brutos)

    # Passo 3: limpeza das dotações
    print("Limpando dotações...")
    dotacoes_limpas, motivos_descarte_dotacoes = (
        limpar_dotacoes_com_diagnostico(dotacoes_brutas)
    )

    if motivos_descarte_dotacoes:
        print(
            f"\n{len(motivos_descarte_dotacoes)} "
            "dotação(ões) descartada(s):"
        )

        for entrada in motivos_descarte_dotacoes:
            numero_licitacao = entrada["dotacao"].get(
                "numero_licitacao"
            )

            print(
                f"  - licitação {numero_licitacao}: "
                f"{entrada['motivo']}"
            )

        print()

    # Passo 4: limpeza das empresas
    print("Limpando empresas...")
    empresas_limpas = limpar_empresas(empresas_brutas)

    # Passo 5: validação dos relacionamentos
    print("Validando relacionamentos...")

    relacionamentos = validar_relacionamentos(
        itens_limpos,
        dotacoes_limpas,
        empresas_limpas,
    )

    itens_validados = relacionamentos["itens_validados"]

    if relacionamentos["itens_sem_dotacao"]:
        print(
            f"AVISO: "
            f"{len(relacionamentos['itens_sem_dotacao'])} "
            "item(ns) sem dotação vinculada."
        )

    if relacionamentos["itens_sem_empresa"]:
        print(
            f"AVISO: "
            f"{len(relacionamentos['itens_sem_empresa'])} "
            "item(ns) sem empresa vinculada."
        )

    if relacionamentos["dotacoes_sem_item"]:
        print(
            f"AVISO: "
            f"{len(relacionamentos['dotacoes_sem_item'])} "
            "dotação(ões) sem item correspondente."
        )

    # Passo 6: preparação dos dados para o banco
    print("Preparando dados para o banco...")

    dados_para_banco = preparar_dados_para_banco(
        itens_validados,
        dotacoes_limpas,
        empresas_limpas,
    )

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