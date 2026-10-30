"""
Limpeza das LICITAÇÕES (contratações) vindas do PNCP (ingestion/pncp.py).

Etapas aplicadas:
    1. Validar o número de controle PNCP (chave da licitação)
    2. Validar o CNPJ do órgão (dígito verificador)
    3. Achatar orgaoEntidade, unidadeOrgao e amparoLegal em colunas
    4. Tratar textos, valores e datas
    5. Remover inválidas e duplicadas (fica a versão atualizada por último)
"""

import re
from collections import Counter
from datetime import datetime
from decimal import Decimal

from app.ingestion.pncp import MODALIDADES_VALIDAS
from app.limpeza.limpar_empresas import padronizar_uf, tratar_texto
from app.limpeza.limpar_itens import tratar_valor, validar_cnpj


def tratar_data_hora(data_str):
    """
    Converte a data do PNCP (ex: '2026-01-09T09:00:00') para datetime.
    A hora é mantida: o prazo das propostas é contado a partir dela.
    """
    if not data_str:
        return None

    try:
        return datetime.fromisoformat(str(data_str).strip())
    except ValueError:
        return None


def tratar_dinheiro(valor):
    """Valor em Decimal com 2 casas (o banco grava Numeric); negativos viram None."""
    valor = tratar_valor(valor)

    if valor is None:
        return None

    return Decimal(str(valor)).quantize(Decimal("0.01"))


def tratar_inteiro(valor):
    """Converte para int, ou None se não for um número."""
    if valor is None or isinstance(valor, bool):
        return None

    try:
        return int(valor)
    except (TypeError, ValueError):
        return None


def padronizar_codigo_ibge(codigo):
    """Mantém só os dígitos e garante 7 caracteres."""
    if not codigo:
        return None

    codigo = re.sub(r"\D", "", str(codigo))

    return codigo if len(codigo) == 7 else None


def tratar_link(link):
    """Remove espaços; links vazios viram None."""
    link = tratar_texto(link)
    return link.replace(" ", "") if link else None


def nome_modalidade(modalidade_id, modalidade_nome):
    """Usa o nome que veio do PNCP; sem ele, o da tabela de modalidades."""
    return tratar_texto(modalidade_nome) or MODALIDADES_VALIDAS.get(modalidade_id)


def motivo_descarte(licitacao):
    """Diz por que a licitação bruta não pode ser usada, ou None se puder."""
    if not isinstance(licitacao, dict):
        return "formato_invalido"

    if not tratar_texto(licitacao.get("numeroControlePNCP")):
        return "sem_numero_controle"

    orgao = licitacao.get("orgaoEntidade") or {}
    if validar_cnpj(orgao.get("cnpj")) is None:
        return "cnpj_orgao_invalido"

    return None


def limpar_licitacao(licitacao):
    """
    Aplica toda a limpeza em uma única licitação (dict vindo do PNCP).
    Retorna a licitação limpa, ou None se for inválida e deve ser descartada.
    """
    if motivo_descarte(licitacao) is not None:
        return None

    orgao = licitacao.get("orgaoEntidade") or {}
    unidade = licitacao.get("unidadeOrgao") or {}
    amparo = licitacao.get("amparoLegal") or {}
    modalidade_id = tratar_inteiro(licitacao.get("modalidadeId"))

    return {
        "numero_controle_pncp": tratar_texto(licitacao["numeroControlePNCP"]),
        "ano_compra": tratar_inteiro(licitacao.get("anoCompra")),
        "sequencial_compra": tratar_inteiro(licitacao.get("sequencialCompra")),
        "numero_compra": tratar_texto(licitacao.get("numeroCompra")),
        "processo": tratar_texto(licitacao.get("processo")),
        "objeto": tratar_texto(licitacao.get("objetoCompra")),
        "informacao_complementar": tratar_texto(licitacao.get("informacaoComplementar")),
        "modalidade_id": modalidade_id,
        "modalidade_nome": nome_modalidade(modalidade_id, licitacao.get("modalidadeNome")),
        "modo_disputa": tratar_texto(licitacao.get("modoDisputaNome")),
        "amparo_legal": tratar_texto(amparo.get("nome")),
        "srp": licitacao.get("srp") is True,
        "situacao_id": tratar_inteiro(licitacao.get("situacaoCompraId")),
        "situacao_nome": tratar_texto(licitacao.get("situacaoCompraNome")),
        "valor_estimado": tratar_dinheiro(licitacao.get("valorTotalEstimado")),
        "valor_homologado": tratar_dinheiro(licitacao.get("valorTotalHomologado")),
        "data_publicacao": tratar_data_hora(licitacao.get("dataPublicacaoPncp")),
        "data_abertura_proposta": tratar_data_hora(licitacao.get("dataAberturaProposta")),
        "data_encerramento_proposta": tratar_data_hora(licitacao.get("dataEncerramentoProposta")),
        "data_atualizacao": tratar_data_hora(
            licitacao.get("dataAtualizacaoGlobal") or licitacao.get("dataAtualizacao")
        ),
        "orgao_cnpj": validar_cnpj(orgao.get("cnpj")),
        "orgao_nome": tratar_texto(orgao.get("razaoSocial")),
        "esfera": tratar_texto(orgao.get("esferaId")),
        "poder": tratar_texto(orgao.get("poderId")),
        "unidade_codigo": tratar_texto(unidade.get("codigoUnidade")),
        "unidade_nome": tratar_texto(unidade.get("nomeUnidade")),
        "municipio_nome": tratar_texto(unidade.get("municipioNome")),
        "codigo_ibge": padronizar_codigo_ibge(unidade.get("codigoIbge")),
        "uf": padronizar_uf(unidade.get("ufSigla")),
        "link_processo": tratar_link(licitacao.get("linkProcessoEletronico")),
    }


def _mais_recente(atual, nova):
    """Entre duas versões da mesma licitação, fica a atualizada por último."""
    data_atual = atual["data_atualizacao"]
    data_nova = nova["data_atualizacao"]

    if data_atual is None:
        return nova
    if data_nova is None:
        return atual

    return nova if data_nova > data_atual else atual


def limpar_licitacoes_pncp(licitacoes):
    """
    Limpa uma lista de licitações vindas da ingestão do PNCP.

    Retorna (licitacoes_limpas, resumo), em que o resumo traz quantas
    entraram, quantas ficaram e o motivo de cada descarte.
    """
    por_numero = {}
    descartes = Counter()

    for licitacao in licitacoes:
        motivo = motivo_descarte(licitacao)
        if motivo is not None:
            descartes[motivo] += 1
            continue

        limpa = limpar_licitacao(licitacao)
        numero = limpa["numero_controle_pncp"]

        if numero in por_numero:
            descartes["duplicada"] += 1
            por_numero[numero] = _mais_recente(por_numero[numero], limpa)
        else:
            por_numero[numero] = limpa

    licitacoes_limpas = list(por_numero.values())

    resumo = {
        "recebidas": len(licitacoes),
        "limpas": len(licitacoes_limpas),
        "descartadas": sum(descartes.values()),
        "motivos_descarte": dict(descartes),
    }

    return licitacoes_limpas, resumo


if __name__ == "__main__":
    # teste rápido e isolado, sem precisar consultar o PNCP
    licitacao_exemplo = {
        "numeroControlePNCP": "41923828000107-1-000002/2026",
        "anoCompra": 2026,
        "sequencialCompra": 2,
        "numeroCompra": "23.12.01/2025.05",
        "processo": "PC.26.01C79-0001",
        "objetoCompra": "AQUISIÇÃO DE  VEICULOS   ZERO QUILOMETROS ",
        "modalidadeId": 6,
        "modalidadeNome": "Pregão - Eletrônico",
        "modoDisputaNome": "Aberto-Fechado",
        "amparoLegal": {"nome": "Lei 14.133/2021, Art. 28, I"},
        "srp": False,
        "situacaoCompraId": 1,
        "situacaoCompraNome": "Divulgada no PNCP",
        "valorTotalEstimado": 2142100.02,
        "valorTotalHomologado": None,
        "dataPublicacaoPncp": "2026-01-12T15:15:39",
        "dataAberturaProposta": "2026-01-09T09:00:00",
        "dataEncerramentoProposta": "2026-01-29T09:00:00",
        "dataAtualizacaoGlobal": "2026-03-05T13:54:23",
        "orgaoEntidade": {
            "cnpj": "41923828000107",
            "razaoSocial": "SECRETARIA DE EDUCACAO",
            "poderId": "E",
            "esferaId": "M",
        },
        "unidadeOrgao": {
            "ufSigla": "CE",
            "municipioNome": "Amontada",
            "codigoIbge": "2300754",
            "codigoUnidade": "1601",
            "nomeUnidade": "SECRETARIA DE EDUCAÇÃO",
        },
        "linkProcessoEletronico": "www.bllcompras.org.br ",
    }

    exemplos = [
        licitacao_exemplo,
        # duplicada proposital, atualizada depois: deve ficar esta (homologada)
        {
            **licitacao_exemplo,
            "valorTotalHomologado": 1980000.00,
            "situacaoCompraNome": "Homologada",
            "dataAtualizacaoGlobal": "2026-04-01T10:00:00",
        },
        # inválida: CNPJ do órgão com dígito errado
        {**licitacao_exemplo, "numeroControlePNCP": "x-1", "orgaoEntidade": {"cnpj": "41923828000100"}},
        # inválida: sem número de controle
        {**licitacao_exemplo, "numeroControlePNCP": "  "},
    ]

    resultado, resumo = limpar_licitacoes_pncp(exemplos)

    print(resumo)
    print()
    for licitacao in resultado:
        print(licitacao)
