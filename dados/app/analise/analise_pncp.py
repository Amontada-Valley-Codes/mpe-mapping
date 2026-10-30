# ============================================================
# ANÁLISES DAS LICITAÇÕES DO PNCP
# Tabela: licitacoes_pncp (uma linha por licitação)
# ============================================================

import pandas as pd

from app.analise.analise import percentual


# ============================================================
# 1. CONFIGURAÇÕES
# ============================================================

# Faixas do valor estimado da licitação. R$ 80 mil é a referência da
# LC 123/2006 (art. 48, I) para itens exclusivos de ME/EPP.
FAIXAS_VALOR = [
    (80_000, "Até R$ 80 mil"),
    (500_000, "R$ 80 mil a R$ 500 mil"),
    (1_500_000, "R$ 500 mil a R$ 1,5 mi"),
    (float("inf"), "Acima de R$ 1,5 mi"),
]

SEM_VALOR = "Sem valor estimado"


# ============================================================
# 2. PREPARAÇÃO
# ============================================================

def classificar_faixa(valor):
    if pd.isna(valor):
        return SEM_VALOR

    for limite, nome in FAIXAS_VALOR:
        if valor <= limite:
            return nome


def preparar_licitacoes(licitacoes):
    """
    Converte tipos e cria as colunas usadas nas análises e nos KPIs.

    homologada: tem valor homologado. A situação do PNCP não serve para
    isso (licitações com valor homologado continuam "Divulgada no PNCP").
    """
    dados = licitacoes.copy()

    for coluna in ("valor_estimado", "valor_homologado"):
        dados[coluna] = pd.to_numeric(dados[coluna], errors="coerce")

    for coluna in ("data_publicacao", "data_abertura_proposta", "data_encerramento_proposta"):
        dados[coluna] = pd.to_datetime(dados[coluna], errors="coerce")

    dados["mes"] = dados["data_publicacao"].dt.strftime("%Y-%m")
    dados["homologada"] = dados["valor_homologado"].notna()

    # Prazo das propostas em dias; datas invertidas ficam sem prazo.
    prazo = (
        dados["data_encerramento_proposta"] - dados["data_abertura_proposta"]
    ).dt.total_seconds() / 86400
    dados["prazo_proposta_dias"] = prazo.where(prazo >= 0)

    dados["faixa_valor"] = dados["valor_estimado"].apply(classificar_faixa)

    return dados


# ============================================================
# 3. AGRUPAMENTO COMUM
# ============================================================

def _agrupar(dados, por, ordenar_por="valor_estimado"):
    """
    Para cada grupo: quantidade, valor estimado, homologadas, valor
    homologado, economia (só nas homologadas) e participação no total.
    """
    homologadas = dados["homologada"] & (dados["valor_estimado"] > 0)

    base = dados.assign(
        estimado_homologadas=dados["valor_estimado"].where(homologadas),
        homologado_valido=dados["valor_homologado"].where(homologadas),
    )

    resultado = (
        base.groupby(por, dropna=False)
        .agg(
            quantidade_licitacoes=("numero_controle_pncp", "size"),
            valor_estimado=("valor_estimado", "sum"),
            quantidade_homologadas=("homologada", "sum"),
            valor_homologado=("valor_homologado", "sum"),
            estimado_homologadas=("estimado_homologadas", "sum"),
            homologado_valido=("homologado_valido", "sum"),
        )
        .reset_index()
    )

    resultado["economia_percentual"] = resultado.apply(
        lambda linha: percentual(
            linha["estimado_homologadas"] - linha["homologado_valido"],
            linha["estimado_homologadas"],
        ),
        axis=1,
    )
    # Sem homologadas não há economia a medir: fica vazio, e não 0%.
    resultado["economia_percentual"] = resultado["economia_percentual"].where(
        resultado["estimado_homologadas"] > 0
    )

    total_quantidade = resultado["quantidade_licitacoes"].sum()
    total_valor = resultado["valor_estimado"].sum()

    resultado["percentual_quantidade"] = resultado["quantidade_licitacoes"].apply(
        lambda quantidade: percentual(quantidade, total_quantidade)
    )
    resultado["percentual_valor_estimado"] = resultado["valor_estimado"].apply(
        lambda valor: percentual(valor, total_valor)
    )

    resultado = resultado.drop(columns=["estimado_homologadas", "homologado_valido"])

    return resultado.sort_values(
        ordenar_por, ascending=ordenar_por == "mes"
    ).reset_index(drop=True)


# ============================================================
# 4. ANÁLISES
# ============================================================

def analisar_por_modalidade(dados):
    return _agrupar(dados, ["modalidade_id", "modalidade_nome"])


def analisar_por_situacao(dados):
    return _agrupar(dados, ["situacao_id", "situacao_nome"])


def analisar_por_municipio(dados):
    return _agrupar(dados, ["codigo_ibge", "municipio_nome"])


def analisar_por_orgao(dados):
    return _agrupar(dados, ["orgao_cnpj", "orgao_nome"])


def analisar_mensal(dados):
    return _agrupar(dados.dropna(subset=["mes"]), ["mes"], ordenar_por="mes")


def analisar_por_faixa_valor(dados):
    ordem = [nome for _, nome in FAIXAS_VALOR] + [SEM_VALOR]
    resultado = _agrupar(dados, ["faixa_valor"])
    resultado["faixa_valor"] = pd.Categorical(resultado["faixa_valor"], ordem, ordered=True)
    resultado = resultado.sort_values("faixa_valor").reset_index(drop=True)
    resultado["faixa_valor"] = resultado["faixa_valor"].astype(str)
    return resultado


ANALISES_PNCP = {
    "modalidade": analisar_por_modalidade,
    "situacao": analisar_por_situacao,
    "municipio": analisar_por_municipio,
    "orgao": analisar_por_orgao,
    "mensal": analisar_mensal,
    "faixa-valor": analisar_por_faixa_valor,
}


def executar_analises_pncp(dados):
    """Roda todas as análises sobre dados já preparados (preparar_licitacoes)."""
    return {nome: analise(dados) for nome, analise in ANALISES_PNCP.items()}


if __name__ == "__main__":
    from app.database.consultas import get_licitacoes_pncp

    dados = preparar_licitacoes(get_licitacoes_pncp())
    print(f"{len(dados)} licitações\n")

    pd.set_option("display.width", 200)
    pd.set_option("display.max_columns", 20)
    for nome, resultado in executar_analises_pncp(dados).items():
        print(f"=== {nome} ===")
        print(resultado.head(10))
        print()
