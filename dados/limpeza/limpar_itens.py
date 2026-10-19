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
    """Remove espaços e pontos nas pontas do número da licitação."""
    if numero is None:
        return None
    numero = str(numero).strip().strip(".")
    return numero if numero else None


def tratar_descricao(descricao):
    """Normaliza espaços na descrição do item."""
    if not descricao:
        return None
    descricao = re.sub(r"\s+", " ", descricao.strip())
    return descricao if descricao else None


def tratar_valor(valor):
    """Converte valores não negativos em float."""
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
    """Converte quantidades positivas em float."""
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
    """Converte uma data ISO para date."""
    if not data_str:
        return None
    try:
        return datetime.fromisoformat(str(data_str)).date()
    except ValueError:
        return None


def validar_cnpj(cnpj):
    """Valida CNPJ numérico tradicional e retorna 14 dígitos ou None.

    Aceita somente 14 dígitos ou o formato 00.000.000/0000-00.
    Não interpreta documentos codificados nem CNPJs alfanuméricos.
    """
    if cnpj is None:
        return None

    cnpj = str(cnpj).strip()
    if not re.fullmatch(r"(?:[0-9]{14}|[0-9]{2}\.[0-9]{3}\.[0-9]{3}/[0-9]{4}-[0-9]{2})", cnpj):
        return None

    cnpj = re.sub(r"\D", "", cnpj)
    if cnpj == cnpj[0] * 14:
        return None

    def calcular_digito(digitos, pesos):
        soma = sum(int(digito) * peso for digito, peso in zip(digitos, pesos))
        resto = soma % 11
        return "0" if resto < 2 else str(11 - resto)

    pesos_primeiro = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
    pesos_segundo = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
    primeiro = calcular_digito(cnpj[:12], pesos_primeiro)
    segundo = calcular_digito(cnpj[:12] + primeiro, pesos_segundo)

    return cnpj if cnpj[-2:] == primeiro + segundo else None


def limpar_item(item):
    """Limpa um item e retorna None se faltarem campos obrigatórios."""
    numero_licitacao = padronizar_numero_licitacao(item.get("numero_licitacao"))
    descricao = tratar_descricao(item.get("descricao_item_licitacao"))
    quantidade = tratar_quantidade(item.get("numero_quantidade_item_licitacao"))
    valor_unitario = tratar_valor(item.get("valor_unitario_item_licitacao"))
    valor_vencedor = tratar_valor(item.get("valor_vencedor_item_licitacao"))
    data_licitacao = tratar_data(item.get("data_realizacao_licitacao"))
    cnpj_vencedor = validar_cnpj(item.get("numero_documento_negociante"))

    campos_obrigatorios = [numero_licitacao, descricao, valor_vencedor, data_licitacao]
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
    """Remove itens inválidos e duplicatas pela licitação e número do item."""
    itens_limpos = []
    chaves_vistas = set()
    for item in itens:
        item_limpo = limpar_item(item)
        if item_limpo is None:
            continue
        chave = (item_limpo["numero_licitacao"], item_limpo["numero_sequencial_item"])
        if chave in chaves_vistas:
            continue
        chaves_vistas.add(chave)
        itens_limpos.append(item_limpo)
    return itens_limpos


if __name__ == "__main__":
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
