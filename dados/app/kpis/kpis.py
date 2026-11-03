"""
KPIs da despesa paga a MPEs, calculados a partir do banco (vw_fato_despesa).

Cada KPI traz valor, unidade, numerador, denominador, fórmula e a cobertura
cadastral do recorte (KPI-05): nenhum percentual é lido sem o seu contexto.
Percentuais vão de 0 a 100; sem base para o cálculo o valor é None, e não 0.
A classificação de porte é a do cadastro ATUAL, não a da data do pagamento (RN-06).

Uso: calcular_kpis(FiltroDespesa(municipio="004", exercicio=2025)) devolve
    {"cobertura_cadastral", "alerta_cobertura", "ressalva", "kpis": [...]}
"""
import os

import pandas as pd

from app.analise.analise import (
    LIMITE_80_MIL,
    _resumo,
    analisar_anual,
    analisar_concentracao,
    analisar_estornos,
    analisar_execucao,
    analisar_natureza_mpe,
    analisar_novos_fornecedores,
    analisar_por_orgao,
    analisar_prazo,
    preparar_dados,
)
from app.database.consultas import FiltroDespesa
from app.database.referencias import NATUREZAS

LIMITE_COBERTURA = 95.0  # abaixo disso o painel avisa que o share pode estar distorcido
META_SHARE_MPE_PADRAO = 25.0  # KPI-17; troque por KPI_META_SHARE_MPE ou pelo parâmetro `meta`
RESSALVA = "O porte é o do cadastro atual, não o da data do pagamento."


def _num(valor):
    return None if valor is None or pd.isna(valor) else float(valor)


def _share(numerador, denominador):
    """Percentual com 2 casas; sem denominador (zero ou nulo) devolve None."""
    numerador, denominador = _num(numerador), _num(denominador)
    return None if not denominador or numerador is None else round(numerador / denominador * 100, 2)


def _kpi(id_, chave, nome, valor, unidade, formula, numerador=None, denominador=None, **detalhes):
    return {
        "id": id_, "chave": chave, "nome": nome,
        "valor": None if valor is None or pd.isna(valor) else round(float(valor), 2),
        "unidade": unidade, "numerador": _num(numerador), "denominador": _num(denominador),
        "formula": formula, "cobertura": None, **({"detalhes": detalhes} if detalhes else {}),
    }


def _tendencia(delta):
    if delta is None or pd.isna(delta):
        return None
    return "alta" if delta > 0.05 else "queda" if delta < -0.05 else "estavel"


def calcular_kpis(filtro: FiltroDespesa | None = None, meta: float | None = None) -> dict:
    filtro = filtro or FiltroDespesa()
    meta = meta if meta is not None else float(os.getenv("KPI_META_SHARE_MPE", META_SHARE_MPE_PADRAO))

    classes = _resumo(filtro, ["classificacao_mpe"]).set_index("classificacao_mpe")
    total = classes["valor_pago"].sum()
    valor_mpe = classes["valor_pago"].get("MPE", 0.0)
    sem_porte = classes["valor_pago"].get("NÃO INFORMADO", 0.0)
    kpis = []

    # KPI-01: principal indicador do projeto
    anual = analisar_anual(filtro)
    variacao_pp = anual["variacao_pp_share_mpe"].iloc[-1] if len(anual) else None
    kpis.append(_kpi(
        "KPI-01", "share_financeiro_mpe", "Share financeiro das MPEs", _share(valor_mpe, total), "%",
        "Σ valor_pago (MPE) ÷ Σ valor_pago (total) × 100", valor_mpe, total,
        sobre_total_com_porte_conhecido=_share(valor_mpe, total - sem_porte),
        variacao_pp=_num(variacao_pp), tendencia=_tendencia(_num(variacao_pp))))

    # KPI-02: CNPJs distintos no período (uma empresa paga várias vezes conta uma vez)
    fornecedores = _resumo(filtro, ["cnpj", "classificacao_mpe"])
    kpis.append(_kpi(
        "KPI-02", "share_fornecedores_mpe", "Share de fornecedores MPE",
        _share((fornecedores["classificacao_mpe"] == "MPE").sum(), len(fornecedores)), "%",
        "CNPJs distintos MPE ÷ CNPJs distintos × 100",
        (fornecedores["classificacao_mpe"] == "MPE").sum(), len(fornecedores)))

    # KPI-03: só pagamentos líquidos (a view já exclui os estornados)
    pagamentos_mpe = classes["qtd_pagamentos"].get("MPE", 0)
    kpis.append(_kpi(
        "KPI-03", "share_pagamentos_mpe", "Share de pagamentos às MPEs",
        _share(pagamentos_mpe, classes["qtd_pagamentos"].sum()), "%",
        "nº de pagamentos a MPE ÷ nº de pagamentos × 100", pagamentos_mpe, classes["qtd_pagamentos"].sum()))

    # KPI-04: um share por natureza; natureza sem despesa fica nula
    elemento_de = {categoria: elemento for elemento, categoria in NATUREZAS.items()}
    for _, linha in analisar_natureza_mpe(filtro).iterrows():
        kpis.append(_kpi(
            "KPI-04", f"share_mpe_natureza_{elemento_de[linha['categoria']]}", f"Share MPE em {linha['categoria']}",
            None if not linha["valor_pago"] else linha["share_mpe"], "%",
            "Σ pago MPE (elemento) ÷ Σ pago (elemento) × 100", linha["valor_mpe"], linha["valor_pago"],
            elemento=elemento_de[linha["categoria"]]))

    # KPI-05: confiabilidade dos demais
    cobertura = _share(total - sem_porte, total)
    kpis.append(_kpi(
        "KPI-05", "cobertura_cadastral", "Cobertura cadastral", cobertura, "%",
        "Σ valor_pago com porte conhecido ÷ Σ valor_pago × 100", total - sem_porte, total,
        alerta=cobertura is not None and cobertura < LIMITE_COBERTURA))

    # KPI-06: empenho contado uma vez
    empenhos = preparar_dados(filtro, ["id_empenho", "classificacao_mpe", "valor_empenhado"]).drop_duplicates("id_empenho")
    kpis.append(_kpi(
        "KPI-06", "share_empenhado_mpe", "Share empenhado às MPEs",
        _share(empenhos.loc[empenhos["classificacao_mpe"] == "MPE", "valor_empenhado"].sum(), empenhos["valor_empenhado"].sum()), "%",
        "Σ valor_empenhado (MPE) ÷ Σ valor_empenhado × 100",
        empenhos.loc[empenhos["classificacao_mpe"] == "MPE", "valor_empenhado"].sum(), empenhos["valor_empenhado"].sum()))

    # KPI-07: share do último ano contra o anterior; ano anterior ausente = nulo
    ultimo = anual.iloc[-1] if len(anual) else None
    kpis.append(_kpi(
        "KPI-07", "variacao_share_mpe", "Variação do share MPE", _num(ultimo["variacao_pp_share_mpe"]) if ultimo is not None else None, "p.p.",
        "share(ano) − share(ano−1); valor MPE: (atual − anterior) ÷ anterior × 100",
        ano=int(ultimo["ano"]) if ultimo is not None else None,
        variacao_percentual_valor=_num(ultimo["variacao_percentual_valor_mpe"]) if ultimo is not None else None))

    # KPI-08: execução MPE x Demais
    execucao = analisar_execucao(filtro, por="classificacao").set_index("grupo")
    taxa = lambda g: _num(execucao["taxa_execucao"].get(g))  # noqa: E731
    gap = None if taxa("MPE") is None or taxa("OUTROS") is None else taxa("MPE") - taxa("OUTROS")
    kpis.append(_kpi(
        "KPI-08", "taxa_execucao_mpe_vs_demais", "Taxa de execução: MPE x Demais", gap, "p.p.",
        "Σ pago ÷ Σ empenhado × 100, por grupo; valor = MPE − Demais",
        taxa_mpe=taxa("MPE"), taxa_demais=taxa("OUTROS")))

    # KPI-09: mediana (robusta a poucos pagamentos muito atrasados), não média
    prazo = analisar_prazo(filtro, por="classificacao").set_index("grupo")
    mediana = lambda g: _num(prazo["mediana_dias"].get(g))  # noqa: E731
    gap_prazo = None if mediana("MPE") is None or mediana("OUTROS") is None else mediana("MPE") - mediana("OUTROS")
    kpis.append(_kpi(
        "KPI-09", "prazo_mediano_gap", "Prazo mediano de pagamento das MPEs", mediana("MPE"), "dias",
        "mediana(dias) MPE; gap = mediana MPE − mediana Demais",
        mediana_demais=mediana("OUTROS"), gap_dias=gap_prazo))

    # KPI-10: dinheiro que fica na economia local
    origem = _resumo(filtro, ["origem", "classificacao_mpe"])
    local_mpe = origem[(origem["origem"] == "LOCAL") & (origem["classificacao_mpe"] == "MPE")]
    mpes = origem[origem["classificacao_mpe"] == "MPE"]
    kpis.append(_kpi(
        "KPI-10", "participacao_mpes_locais", "Participação de MPEs locais", _share(local_mpe["valor_pago"].sum(), total), "%",
        "Σ pago a MPE do próprio município ÷ Σ pago total × 100", local_mpe["valor_pago"].sum(), total,
        percentual_mpes_locais_entre_as_mpes=_share(local_mpe["qtd_fornecedores"].sum(), mpes["qtd_fornecedores"].sum())))

    # KPI-11: ticket médio por pagamento e por fornecedor, com a mediana dos pagamentos
    valores = preparar_dados(filtro, ["classificacao_mpe", "valor_pago"])
    medianas = valores.groupby("classificacao_mpe")["valor_pago"].median()
    for grupo in ("MPE", "OUTROS"):
        pagamentos = classes["qtd_pagamentos"].get(grupo, 0)
        fornecedores_grupo = (fornecedores["classificacao_mpe"] == grupo).sum()
        valor_grupo = classes["valor_pago"].get(grupo, 0)
        kpis.append(_kpi(
            "KPI-11", f"ticket_medio_{grupo.lower()}", f"Ticket médio ({grupo})",
            valor_grupo / pagamentos if pagamentos else None, "R$",
            "Σ pago ÷ nº de pagamentos", valor_grupo, pagamentos,
            por_fornecedor=_num(valor_grupo / fornecedores_grupo) if fornecedores_grupo else None,
            mediana_pagamento=_num(medianas.get(grupo))))

    # KPI-12: mercado concentrado (HHI > 2.500) tende a excluir MPEs
    geral = analisar_concentracao(filtro).query("grupo == 'GERAL'")
    kpis.append(_kpi(
        "KPI-12", "concentracao_hhi", "Concentração de fornecedores (HHI)", geral["hhi"].iloc[0] if len(geral) else None, "pontos (0 a 10.000)",
        "HHI = Σ (share_i × 100)²; top10 = Σ pago dos 10 maiores ÷ total",
        percentual_top10=_num(geral["percentual_top10"].iloc[0]) if len(geral) else None,
        leitura="até 1.500 desconcentrado; 1.500 a 2.500 moderado; acima de 2.500 concentrado"))

    # KPI-13: exige histórico de pelo menos dois exercícios
    novos = analisar_novos_fornecedores(filtro)
    mpes_novos = novos[novos["porte"].isin(["ME", "EPP"])]
    if len(mpes_novos):
        ano = mpes_novos["ano"].max()
        recorte = mpes_novos[mpes_novos["ano"] == ano]
        kpis.append(_kpi(
            "KPI-13", "novos_fornecedores_mpe", "Novos fornecedores MPE", recorte["novos"].sum(), "fornecedores",
            "novos = CNPJs MPE sem pagamento em anos anteriores; retenção = MPEs do ano−1 pagas também no ano",
            ano=int(ano), retidos=int(recorte["retidos"].sum()), base_ano_anterior=int(recorte["base_anterior"].sum()),
            taxa_retencao=_share(recorte["retidos"].sum(), recorte["base_anterior"].sum())))
    else:
        kpis.append(_kpi("KPI-13", "novos_fornecedores_mpe", "Novos fornecedores MPE", None, "fornecedores",
                         "novos = CNPJs MPE sem pagamento em anos anteriores",
                         aviso=novos.attrs.get("aviso", "Sem MPEs em mais de um exercício.")))

    # KPI-14: retrabalho/qualidade; usa os estornos conciliados na limpeza
    estornos = analisar_estornos(filtro).set_index("grupo")
    kpis.append(_kpi(
        "KPI-14", "taxa_estorno", "Taxa de estorno", _share(estornos["valor_estornado"].sum(), estornos["valor_pago_bruto"].sum()), "%",
        "Σ valor estornado ÷ Σ valor pago bruto × 100", estornos["valor_estornado"].sum(), estornos["valor_pago_bruto"].sum(),
        por_porte={p: _share(l["valor_estornado"], l["valor_pago_bruto"]) for p, l in estornos.iterrows()}))

    # KPI-15: restos a pagar (pagos em ano posterior ao exercício)
    restos = _resumo(filtro, ["classificacao_mpe", "restos_a_pagar"])
    restos = restos[restos["restos_a_pagar"].astype(bool)]
    kpis.append(_kpi(
        "KPI-15", "restos_a_pagar_mpe", "Restos a pagar destinados a MPE",
        _share(restos.loc[restos["classificacao_mpe"] == "MPE", "valor_pago"].sum(), restos["valor_pago"].sum()), "%",
        "Σ pago MPE em restos a pagar ÷ Σ restos a pagar × 100",
        restos.loc[restos["classificacao_mpe"] == "MPE", "valor_pago"].sum(), restos["valor_pago"].sum()))

    # KPI-16: proxy da reserva da LC 123/2006, art. 48, I (a regra legal vale para licitações)
    pequenos = preparar_dados(filtro, ["id_empenho", "classificacao_mpe", "valor_empenhado", "valor_pago"])
    pequenos = pequenos[pequenos["valor_empenhado"] <= LIMITE_80_MIL]
    pago_pequenos_mpe = pequenos.loc[pequenos["classificacao_mpe"] == "MPE", "valor_pago"].sum()
    kpis.append(_kpi(
        "KPI-16", "share_mpe_ate_80_mil", "Share MPE em empenhos até R$ 80 mil",
        _share(pago_pequenos_mpe, pequenos["valor_pago"].sum()), "%",
        "Σ pago MPE em empenhos ≤ R$ 80 mil ÷ Σ pago em empenhos ≤ R$ 80 mil × 100",
        pago_pequenos_mpe, pequenos["valor_pago"].sum(),
        ressalva="Proxy: a reserva da LC 123/2006, art. 48, I vale para licitações."))

    # KPI-17: meta configurável
    orgaos = analisar_por_orgao(filtro)
    acima = int((orgaos["share_mpe"] >= meta).sum())
    kpis.append(_kpi(
        "KPI-17", "orgaos_acima_da_meta", "Órgãos acima da meta de share MPE", _share(acima, len(orgaos)), "%",
        f"nº de órgãos com share MPE ≥ {meta:g}% ÷ nº de órgãos × 100", acima, len(orgaos), meta=meta))

    for kpi in kpis:
        kpi["cobertura"] = cobertura
    return {
        "cobertura_cadastral": cobertura,
        "alerta_cobertura": cobertura is not None and cobertura < LIMITE_COBERTURA,
        "ressalva": RESSALVA,
        "kpis": kpis,
    }
