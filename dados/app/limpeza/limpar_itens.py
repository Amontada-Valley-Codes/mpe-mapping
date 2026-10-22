"""
Limpeza dos dados de ITENS de licitação vindos da ingestão (TCE-CE).

Etapas aplicadas:
    1. Padronizar número da licitação
    2. Tratar descrição do item
    3. Padronizar quantidade e valores
    4. Tratar datas
    5. Validar CNPJ do vencedor
    6. Remover registros inválidos/duplicados
"""

import re
from datetime import datetime


def padronizar_numero_licitacao(numero):
    """
    Remove espaços e ponto(s) sobrando (ex: no início/fim), e garante
    que o número da licitação seja string.
    """
    if numero is None:
        return None

    numero = str(numero).strip()
    numero = numero.strip(".")  # remove ponto final (ou pontos nas pontas)

    return numero if numero else None


def tratar_descricao(descricao):
    """
    Remove espaços extras e normaliza a descrição do item.
    Mantém o texto original em maiúsculas (como já vem do TCE),
    só limpa espaços duplicados e nas pontas.
    """
    if not descricao:
        return None

    descricao = descricao.strip()
    # troca múltiplos espaços seguidos por um único espaço
    descricao = re.sub(r"\s+", " ", descricao)

    return descricao if descricao else None


def tratar_valor(valor):
    """
    Garante que o valor seja float e descarta valores negativos
    (valor de licitação nunca deveria ser negativo).
    """
    if valor is None:
        return None

    try:
        valor = float(valor)
    except (TypeError, ValueError):
        return None

    if valor < 0:
        return None

    return valor


def tratar_quantidade(quantidade):
    """Garante que a quantidade seja float e maior que zero."""
    if quantidade is None:
        return None

    try:
        quantidade = float(quantidade)
    except (TypeError, ValueError):
        return None

    if quantidade <= 0:
        return None

    return quantidade


def tratar_data(data_str):
    """
    Converte a data (formato ISO vindo do TCE, ex: '2026-01-08T00:00:00')
    para um objeto date do Python.
    """
    if not data_str:
        return None

    try:
        # o TCE manda com hora fixa em 00:00:00, então pegamos só a parte da data
        return datetime.fromisoformat(str(data_str)).date()
    except ValueError:
        return None


def validar_cnpj(cnpj):
    """
    Valida um CNPJ pelo algoritmo oficial de dígito verificador.
    Retorna o CNPJ limpo (só números) se for válido, ou None se inválido.
    """
    if not cnpj:
        return None

    cnpj = re.sub(r"\D", "", str(cnpj))  # remove qualquer caractere não numérico

    if len(cnpj) != 14:
        return None

    # CNPJs com todos os dígitos iguais são inválidos (ex: 00000000000000)
    if cnpj == cnpj[0] * 14:
        return None

    def calcular_digito(cnpj_parcial):
        pesos = list(range(len(cnpj_parcial) + 1, 1, -1))
        # o peso "gira" entre 2 e 9 no CNPJ
        pesos = [((p - 2) % 8) + 2 for p in pesos]
        soma = sum(int(d) * p for d, p in zip(cnpj_parcial, pesos))
        resto = soma % 11
        return "0" if resto < 2 else str(11 - resto)

    digito_1 = calcular_digito(cnpj[:12])
    digito_2 = calcular_digito(cnpj[:12] + digito_1)

    if cnpj[-2:] == digito_1 + digito_2:
        return cnpj

    return None


def limpar_item(item):
    """
    Aplica toda a limpeza em um único item (dict vindo da ingestão).
    Retorna o item limpo, ou None se o item for inválido e deve ser descartado.
    """
    numero_licitacao = padronizar_numero_licitacao(item.get("numero_licitacao"))
    descricao = tratar_descricao(item.get("descricao_item_licitacao"))
    quantidade = tratar_quantidade(item.get("numero_quantidade_item_licitacao"))
    valor_unitario = tratar_valor(item.get("valor_unitario_item_licitacao"))
    valor_vencedor = tratar_valor(item.get("valor_vencedor_item_licitacao"))
    data_licitacao = tratar_data(item.get("data_realizacao_licitacao"))
    cnpj_vencedor = validar_cnpj(item.get("numero_documento_negociante"))

    # campos considerados obrigatórios: sem eles, o registro não tem valor analítico
    campos_obrigatorios = [
        numero_licitacao,
        descricao,
        valor_vencedor,
        data_licitacao,
    ]

    if any(campo is None for campo in campos_obrigatorios):
        return None

    return {
        "codigo_municipio": item.get("codigo_municipio"),
        "numero_licitacao": numero_licitacao,
        "numero_sequencial_item": item.get("numero_sequencial_item_licitacao"),
        "data_licitacao": data_licitacao,
        "descricao_item": descricao,
        "unidade_medida": item.get("descricao_unidade_item_licitacao"),
        "quantidade": quantidade,
        "valor_unitario": valor_unitario,
        "valor_vencedor": valor_vencedor,
        "cnpj_vencedor": cnpj_vencedor,
        "tipo_negociante": item.get("codigo_tipo_negociante"),
        "data_referencia": item.get("data_referencia_doc"),
    }


def limpar_itens(itens):
    """
    Limpa uma lista de itens vindos da ingestão.
    Remove inválidos e duplicados.
    Retorna a lista de itens limpos.
    """
    itens_limpos = []
    chaves_vistas = set()

    for item in itens:
        item_limpo = limpar_item(item)

        if item_limpo is None:
            continue

        # chave única de um item: licitação + número sequencial do item
        chave = (item_limpo["numero_licitacao"], item_limpo["numero_sequencial_item"])

        if chave in chaves_vistas:
            continue

        chaves_vistas.add(chave)
        itens_limpos.append(item_limpo)

    return itens_limpos


if __name__ == "__main__":
    # teste rápido e isolado, sem precisar rodar a ingestão inteira
    itens_exemplo = [
        {
            "codigo_municipio": "010",
            "data_realizacao_licitacao": "2026-01-08T00:00:00",
            "numero_licitacao": "080101202502",
            "numero_sequencial_item_licitacao": 9,
            "numero_documento_negociante": "57685527000114",
            "descricao_item_licitacao": "PRESTAÇÃO   DE SERVIÇOS  ",
            "valor_vencedor_item_licitacao": 95000.0,
            "codigo_tipo_negociante": "1",
            "descricao_unidade_item_licitacao": "SERVIÇO",
            "numero_quantidade_item_licitacao": 1.0,
            "valor_unitario_item_licitacao": 95000.0,
            "data_referencia_doc": 202601,
        },
        # duplicado proposital, deve ser removido
        {
            "codigo_municipio": "010",
            "data_realizacao_licitacao": "2026-01-08T00:00:00",
            "numero_licitacao": "080101202502",
            "numero_sequencial_item_licitacao": 9,
            "numero_documento_negociante": "57685527000114",
            "descricao_item_licitacao": "PRESTAÇÃO DE SERVIÇOS",
            "valor_vencedor_item_licitacao": 95000.0,
            "codigo_tipo_negociante": "1",
            "descricao_unidade_item_licitacao": "SERVIÇO",
            "numero_quantidade_item_licitacao": 1.0,
            "valor_unitario_item_licitacao": 95000.0,
            "data_referencia_doc": 202601,
        },
        # inválido, CNPJ com dígito verificador errado
        {
            "codigo_municipio": "010",
            "data_realizacao_licitacao": "2026-01-09T00:00:00",
            "numero_licitacao": "080101202503",
            "numero_sequencial_item_licitacao": 1,
            "numero_documento_negociante": "11111111111111",
            "descricao_item_licitacao": "ITEM QUALQUER",
            "valor_vencedor_item_licitacao": 500.0,
            "codigo_tipo_negociante": "1",
            "descricao_unidade_item_licitacao": "UNIDADE",
            "numero_quantidade_item_licitacao": 2.0,
            "valor_unitario_item_licitacao": 250.0,
            "data_referencia_doc": 202601,
        },
    ]

    resultado = limpar_itens(itens_exemplo)

    print(f"Itens recebidos: {len(itens_exemplo)}")
    print(f"Itens limpos: {len(resultado)}")
    print()
    for item in resultado:
        print(item)