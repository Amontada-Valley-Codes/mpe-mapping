"""
KPIs das licitações do PNCP.

Recebem os dados já preparados por analise/analise_pncp.preparar_licitacoes.
Percentuais vão de 0 a 100. Um KPI sem base para o cálculo (ex: economia
sem nenhuma homologada) volta None, e não 0.
"""

import pandas as pd

from app.analise.analise import percentual
from app.analise.analise_pncp import FAIXAS_VALOR

PREGAO_ELETRONICO = 6
CONTRATACAO_DIRETA = {8, 9}  # dispensa e inexigibilidade
LIMITE_EXCLUSIVO_MPE = FAIXAS_VALOR[0][0]


def _numero(valor, casas=2):
    """Float arredondado e pronto para JSON; NaN vira None."""
    if valor is None or pd.isna(valor):
        return None
    return round(float(valor), casas)


def _percentual_ou_none(parte, total):
    return _numero(percentual(parte, total)) if total else None


def economia(dados):
    """
    Economia nas homologadas: (estimado - homologado) / estimado.
    Só entram as que têm os dois valores e estimado maior que zero.
    """
    base = dados[dados["homologada"] & (dados["valor_estimado"] > 0)]
    estimado = base["valor_estimado"].sum()
    homologado = base["valor_homologado"].sum()

    return {
        "economia_valor": _numero(estimado - homologado) if len(base) else None,
        "economia_percentual": _percentual_ou_none(estimado - homologado, estimado),
    }


def qualidade_processo(dados):
    """
    Cobertura/qualidade do PNCP (sem equivalente ao KPI-05 do TCE, que mede
    cobertura cadastral): % de licitações cujo prazo de proposta já encerrou e
    continuam sem homologação registrada (indício de processo parado ou
    cadastro desatualizado), e o tempo entre a publicação e a última
    atualização nas que já homologaram (proxy do tempo até a homologação).
    """
    prazo_encerrado = dados["data_encerramento_proposta"].notna() & (
        dados["data_encerramento_proposta"] < pd.Timestamp.now()
    )
    sem_homologacao_apos_prazo = prazo_encerrado & ~dados["homologada"]

    homologadas = dados[dados["homologada"] & dados["data_atualizacao"].notna()]
    tempo_ate_homologacao = (
        homologadas["data_atualizacao"] - homologadas["data_publicacao"]
    ).dt.total_seconds() / 86400

    return {
        "percentual_sem_homologacao_apos_prazo": _percentual_ou_none(
            sem_homologacao_apos_prazo.sum(), prazo_encerrado.sum()
        ),
        "tempo_medio_publicacao_homologacao_dias": _numero(tempo_ate_homologacao.mean(), 1),
    }


def calcular_kpis_pncp(dados):
    total = len(dados)
    homologadas = int(dados["homologada"].sum())

    return {
        "total_licitacoes": total,
        "valor_estimado_total": _numero(dados["valor_estimado"].sum()),
        "valor_homologado_total": _numero(dados["valor_homologado"].sum()),
        "ticket_medio_estimado": _numero(dados["valor_estimado"].mean()),
        "quantidade_homologadas": homologadas,
        "taxa_homologacao": _percentual_ou_none(homologadas, total),
        **economia(dados),
        "percentual_pregao_eletronico": _percentual_ou_none(
            (dados["modalidade_id"] == PREGAO_ELETRONICO).sum(), total
        ),
        "percentual_contratacao_direta": _percentual_ou_none(
            dados["modalidade_id"].isin(CONTRATACAO_DIRETA).sum(), total
        ),
        "percentual_srp": _percentual_ou_none(dados["srp"].sum(), total),
        "percentual_ate_80_mil": _percentual_ou_none(
            (dados["valor_estimado"] <= LIMITE_EXCLUSIVO_MPE).sum(), total
        ),
        "prazo_medio_proposta_dias": _numero(dados["prazo_proposta_dias"].mean(), 1),
        "prazo_mediano_proposta_dias": _numero(dados["prazo_proposta_dias"].median(), 1),
        **qualidade_processo(dados),
    }


if __name__ == "__main__":
    from app.analise.analise_pncp import preparar_licitacoes
    from app.database.consultas import get_licitacoes_pncp

    for chave, valor in calcular_kpis_pncp(preparar_licitacoes(get_licitacoes_pncp())).items():
        print(f"{chave:32} {valor}")
