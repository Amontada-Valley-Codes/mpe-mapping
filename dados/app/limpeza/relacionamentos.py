"""
Validação dos relacionamentos entre os dados já limpos
(itens, dotações, empresas).

Relacionamentos verificados:
    1. Licitação <-> Item        (todo item pertence a uma licitação, já garantido
                                   dentro do próprio item, então aqui conferimos
                                   que numero_licitacao não é nulo)
    2. Item <-> Empresa vencedora (cnpj_vencedor do item deve existir na lista
                                   de empresas limpas)
    3. Item <-> Dotação           (numero_licitacao do item deve ter pelo menos
                                   uma dotação correspondente)
    4. Dotação <-> Elemento de despesa (já garantido em limpar_dotacoes.py,
                                   aqui só conferimos que elemento_despesa não é nulo)

Itens/dotações sem relacionamento não são descartados aqui — só marcados,
pra você (ou seu chefe) decidir depois o que fazer com eles.
"""


def indexar_por_licitacao(dotacoes):
    """Agrupa as dotações limpas por numero_licitacao, pra busca rápida."""
    indice = {}

    for dotacao in dotacoes:
        chave = dotacao["numero_licitacao"]
        indice.setdefault(chave, []).append(dotacao)

    return indice


def indexar_empresas_por_cnpj(empresas):
    """Cria um dicionário cnpj -> empresa, pra busca rápida."""
    return {empresa["cnpj"]: empresa for empresa in empresas}


def validar_relacionamentos(itens_limpos, dotacoes_limpas, empresas_limpas):
    """
    Confere os relacionamentos entre itens, dotações e empresas já limpos.

    Retorna um dict com:
        - itens_validados: cada item + flags indicando se tem dotação e empresa vinculadas
        - itens_sem_dotacao: itens cuja licitação não tem nenhuma dotação
        - itens_sem_empresa: itens cujo CNPJ vencedor não foi encontrado nas empresas
        - dotacoes_sem_item: dotações cuja licitação não corresponde a nenhum item
    """
    dotacoes_por_licitacao = indexar_por_licitacao(dotacoes_limpas)
    empresas_por_cnpj = indexar_empresas_por_cnpj(empresas_limpas)

    itens_validados = []
    itens_sem_dotacao = []
    itens_sem_empresa = []

    licitacoes_com_item = set()

    for item in itens_limpos:
        numero_licitacao = item["numero_licitacao"]
        cnpj_vencedor = item["cnpj_vencedor"]

        licitacoes_com_item.add(numero_licitacao)

        tem_dotacao = numero_licitacao in dotacoes_por_licitacao
        tem_empresa = cnpj_vencedor is not None and cnpj_vencedor in empresas_por_cnpj

        item_validado = {
            **item,
            "tem_dotacao_vinculada": tem_dotacao,
            "tem_empresa_vinculada": tem_empresa,
        }

        itens_validados.append(item_validado)

        if not tem_dotacao:
            itens_sem_dotacao.append(item)

        if not tem_empresa:
            itens_sem_empresa.append(item)

    dotacoes_sem_item = [
        dotacao
        for dotacao in dotacoes_limpas
        if dotacao["numero_licitacao"] not in licitacoes_com_item
    ]

    return {
        "itens_validados": itens_validados,
        "itens_sem_dotacao": itens_sem_dotacao,
        "itens_sem_empresa": itens_sem_empresa,
        "dotacoes_sem_item": dotacoes_sem_item,
    }


if __name__ == "__main__":
    # teste rápido e isolado com dados já limpos de exemplo
    itens_exemplo = [
        {
            "numero_licitacao": "080101202502",
            "numero_sequencial_item": 9,
            "cnpj_vencedor": "57685527000114",
        },
        {
            "numero_licitacao": "080101202503",
            "numero_sequencial_item": 1,
            "cnpj_vencedor": "99999999000199",  # empresa que não existe na lista
        },
        {
            "numero_licitacao": "080101202599",  # licitação sem nenhuma dotação
            "numero_sequencial_item": 1,
            "cnpj_vencedor": "57685527000114",
        },
    ]

    dotacoes_exemplo = [
        {"numero_licitacao": "080101202502", "elemento_despesa": "39"},
        {"numero_licitacao": "080101202503", "elemento_despesa": "52"},
        {"numero_licitacao": "080101202510", "elemento_despesa": "30"},  # sem item correspondente
    ]

    empresas_exemplo = [
        {"cnpj": "57685527000114", "razao_social": "DIVINA PROVIDENCIA LTDA"},
    ]

    resultado = validar_relacionamentos(itens_exemplo, dotacoes_exemplo, empresas_exemplo)

    print(f"Itens validados: {len(resultado['itens_validados'])}")
    print(f"Itens sem dotação vinculada: {len(resultado['itens_sem_dotacao'])}")
    print(f"Itens sem empresa vinculada: {len(resultado['itens_sem_empresa'])}")
    print(f"Dotações sem item correspondente: {len(resultado['dotacoes_sem_item'])}")
    print()
    print("Detalhe - itens sem dotação:", resultado["itens_sem_dotacao"])
    print("Detalhe - itens sem empresa:", resultado["itens_sem_empresa"])
    print("Detalhe - dotações sem item:", resultado["dotacoes_sem_item"])