"""
Análises da despesa paga a MPEs (nova ingestão).

Tudo vem do banco (RN-09): a vw_fato_despesa, uma linha por pagamento líquido,
é a fonte única. Sempre que possível o GROUP BY roda no Postgres
(consultas.resumir_despesa); só as análises que precisam de cada linha
(prazo, faixas por empenho, alertas) puxam linhas.

Cada análise recebe um FiltroDespesa e devolve um DataFrame pronto para a API
e para os gráficos. Valores em R$ (float, já somados em NUMERIC no banco);
percentuais de 0 a 100. A classificação de porte é a do cadastro ATUAL (RN-06).
O registro ANALISES permite chamar cada análise pelo nome (rota /analise/{nome}).
"""
from dataclasses import replace
from datetime import date

import numpy as np
import pandas as pd

from app.database.consultas import (
    FiltroDespesa,
    get_controle_ingestao,
    get_empresas,
    get_fato_despesa,
    get_pendencias_cadastrais,
    get_ultimos_relatorios,
    resumir_despesa,
    resumir_pagamentos,
    vw_fato_despesa,
)
from app.database.referencias import NATUREZAS, carregar_municipios

# ============================================================
# 1. CONFIGURAÇÕES
# ============================================================

PORTES = ["ME", "EPP", "DEMAIS", "NÃO INFORMADO"]
ORIGENS = ["LOCAL", "CEARÁ", "OUTRA UF", "NÃO INFORMADO"]

# Faixas do valor do empenho. R$ 80 mil é o proxy da reserva da LC 123/2006,
# art. 48, I; a regra legal vale para licitações, então é só uma referência.
LIMITE_80_MIL = 80_000
FAIXAS_EMPENHO = [
    (10_000, "Até R$ 10 mil"),
    (50_000, "R$ 10 mil a R$ 50 mil"),
    (LIMITE_80_MIL, "R$ 50 mil a R$ 80 mil"),
    (500_000, "R$ 80 mil a R$ 500 mil"),
    (float("inf"), "Acima de R$ 500 mil"),
]
FAIXAS_IDADE = [(1, "Menos de 1 ano"), (3, "1 a 3 anos"), (5, "3 a 5 anos"), (10, "5 a 10 anos"), (float("inf"), "Mais de 10 anos")]

FUNCOES = {
    "01": "Legislativa", "02": "Judiciária", "03": "Essencial à Justiça", "04": "Administração",
    "05": "Defesa Nacional", "06": "Segurança Pública", "07": "Relações Exteriores", "08": "Assistência Social",
    "09": "Previdência Social", "10": "Saúde", "11": "Trabalho", "12": "Educação", "13": "Cultura",
    "14": "Direitos da Cidadania", "15": "Urbanismo", "16": "Habitação", "17": "Saneamento",
    "18": "Gestão Ambiental", "19": "Ciência e Tecnologia", "20": "Agricultura", "21": "Organização Agrária",
    "22": "Indústria", "23": "Comércio e Serviços", "24": "Comunicações", "25": "Energia", "26": "Transporte",
    "27": "Desporto e Lazer", "28": "Encargos Especiais",
}

# Divisões da CNAE 2.0 (2 primeiros dígitos do cnae_principal).
CNAE_DIVISOES = {
    "01": "Agricultura e pecuária", "02": "Produção florestal", "03": "Pesca e aquicultura",
    "05": "Extração de carvão mineral", "06": "Petróleo e gás natural", "07": "Minerais metálicos",
    "08": "Minerais não metálicos", "09": "Apoio à extração mineral", "10": "Produtos alimentícios",
    "11": "Bebidas", "12": "Produtos do fumo", "13": "Produtos têxteis", "14": "Vestuário e acessórios",
    "15": "Couros, artefatos e calçados", "16": "Produtos de madeira", "17": "Celulose e papel",
    "18": "Impressão e reprodução", "19": "Derivados do petróleo e biocombustíveis", "20": "Produtos químicos",
    "21": "Farmoquímicos e farmacêuticos", "22": "Borracha e plástico", "23": "Minerais não metálicos (produtos)",
    "24": "Metalurgia", "25": "Produtos de metal", "26": "Informática, eletrônicos e ópticos",
    "27": "Máquinas e materiais elétricos", "28": "Máquinas e equipamentos", "29": "Veículos automotores",
    "30": "Outros equipamentos de transporte", "31": "Móveis", "32": "Produtos diversos",
    "33": "Manutenção e instalação de máquinas", "35": "Eletricidade e gás", "36": "Água",
    "37": "Esgoto", "38": "Resíduos e reciclagem", "39": "Descontaminação", "41": "Construção de edifícios",
    "42": "Obras de infraestrutura", "43": "Serviços especializados para construção",
    "45": "Comércio e reparação de veículos", "46": "Comércio por atacado", "47": "Comércio varejista",
    "49": "Transporte terrestre", "50": "Transporte aquaviário", "51": "Transporte aéreo",
    "52": "Armazenamento e apoio ao transporte", "53": "Correio e entregas", "55": "Alojamento",
    "56": "Alimentação", "58": "Edição", "59": "Cinema, vídeo e música", "60": "Rádio e televisão",
    "61": "Telecomunicações", "62": "Tecnologia da informação", "63": "Serviços de informação",
    "64": "Serviços financeiros", "65": "Seguros e previdência", "66": "Apoio aos serviços financeiros",
    "68": "Atividades imobiliárias", "69": "Jurídicas, contabilidade e auditoria",
    "70": "Sedes de empresas e consultoria em gestão", "71": "Arquitetura, engenharia e testes",
    "72": "Pesquisa e desenvolvimento", "73": "Publicidade e pesquisa de mercado",
    "74": "Outras atividades profissionais e técnicas", "75": "Veterinárias", "77": "Aluguéis não imobiliários",
    "78": "Mão de obra (seleção e locação)", "79": "Agências de viagens", "80": "Vigilância e segurança",
    "81": "Serviços para edifícios e paisagismo", "82": "Serviços de escritório e apoio administrativo",
    "84": "Administração pública", "85": "Educação", "86": "Saúde humana",
    "87": "Saúde com assistência social residencial", "88": "Assistência social sem alojamento",
    "90": "Artes e espetáculos", "91": "Patrimônio cultural e ambiental", "92": "Jogos de azar e apostas",
    "93": "Esporte, recreação e lazer", "94": "Organizações associativas",
    "95": "Reparação de informática e objetos pessoais", "96": "Outros serviços pessoais",
    "97": "Serviços domésticos", "99": "Organismos internacionais",
}

# Dimensão de cada valor aceito em `por`.
_POR = {
    "porte": "porte",
    "classificacao": "classificacao_mpe",
    "natureza": "categoria_despesa",
    "orgao": "nome_orgao",
}


# ============================================================
# 2. FUNÇÕES AUXILIARES
# ============================================================

def percentual(parte, total):
    """Calcula percentual sem divisão por zero."""
    if pd.isna(total) or total == 0:
        return 0.0

    return (parte / total) * 100


def _pct(parte, total) -> pd.Series:
    """Percentual por linha; total zero vira NaN (sem base), e não 0%."""
    return parte / total.where(total > 0) * 100


def exigir_colunas(colunas):
    """Confere se as colunas pedidas existem na vw_fato_despesa."""
    faltantes = [c for c in colunas if c not in vw_fato_despesa.c]
    if faltantes:
        raise ValueError(f"Colunas que a vw_fato_despesa não tem: {faltantes}")


def _flt(df: pd.DataFrame) -> pd.DataFrame:
    """Decimal do banco -> float, nas colunas de valor."""
    for coluna in ("valor_pago", "valor_empenhado", "valor_estornado"):
        if coluna in df:
            df[coluna] = df[coluna].astype(float)
    return df


def preparar_dados(filtro: FiltroDespesa | None = None, colunas: list[str] | None = None) -> pd.DataFrame:
    """Linhas da vw_fato_despesa, com os filtros aplicados no SQL (ANA-01)."""
    if colunas:
        exigir_colunas(colunas)
    return _flt(get_fato_despesa(filtro, colunas))


def _resumo(filtro, por: list[str]) -> pd.DataFrame:
    """GROUP BY no banco; quantidades como qtd_*."""
    df = _flt(resumir_despesa(por, filtro))
    return df.rename(columns={
        "quantidade_pagamentos": "qtd_pagamentos",
        "quantidade_empenhos": "qtd_empenhos",
        "quantidade_fornecedores": "qtd_fornecedores",
    })


def _dimensao(por: str) -> str:
    if por not in _POR:
        raise ValueError(f"por inválido: {por!r}; use {sorted(_POR)}")
    return _POR[por]


def _completar(df: pd.DataFrame, coluna: str, valores: list, preencher=0.0) -> pd.DataFrame:
    """Garante uma linha para cada valor esperado (ex.: as 7 naturezas, mesmo sem despesa)."""
    base = pd.DataFrame({coluna: valores})
    return base.merge(df, on=coluna, how="left").fillna(preencher)


def _com_share_mpe(df: pd.DataFrame, chaves: list[str]) -> pd.DataFrame:
    """De um resumo por chaves + classificacao_mpe: valor_pago, valor_mpe e share_mpe por chave."""
    total = df.groupby(chaves, dropna=False, as_index=False)["valor_pago"].sum()
    mpe = (
        df[df["classificacao_mpe"] == "MPE"]
        .groupby(chaves, dropna=False, as_index=False)["valor_pago"].sum()
        .rename(columns={"valor_pago": "valor_mpe"})
    )
    resultado = total.merge(mpe, on=chaves, how="left").fillna({"valor_mpe": 0.0})
    resultado["share_mpe"] = _pct(resultado["valor_mpe"], resultado["valor_pago"])
    return resultado


def _faixa(valor, faixas, ate_incluso=True) -> str:
    for limite, nome in faixas:
        if valor <= limite if ate_incluso else valor < limite:
            return nome
    return faixas[-1][1]


def _vazio(colunas: list[str], aviso: str | None = None) -> pd.DataFrame:
    df = pd.DataFrame(columns=colunas)
    if aviso:
        df.attrs["aviso"] = aviso
    return df


# ============================================================
# 3. PORTE, NATUREZA E CRUZAMENTO (ANA-02 a ANA-04)
# ============================================================

def analisar_por_porte(filtro: FiltroDespesa | None = None, por: str = "porte") -> pd.DataFrame:
    """
    Valor, pagamentos, empenhos, fornecedores e percentuais por porte (ME, EPP,
    DEMAIS, NÃO INFORMADO). Com por="classificacao": MPE x OUTROS x NÃO INFORMADO.
    """
    if por not in ("porte", "classificacao"):
        raise ValueError("por deve ser 'porte' ou 'classificacao'")
    coluna = _dimensao(por)
    df = _resumo(filtro, [coluna])
    esperados = PORTES if coluna == "porte" else ["MPE", "OUTROS", "NÃO INFORMADO"]
    df = _completar(df, coluna, esperados + [v for v in df[coluna] if v not in esperados])
    df["percentual_valor"] = _pct(df["valor_pago"], pd.Series(df["valor_pago"].sum(), index=df.index))
    df["percentual_fornecedores"] = _pct(df["qtd_fornecedores"], pd.Series(df["qtd_fornecedores"].sum(), index=df.index))
    return df.fillna({"percentual_valor": 0.0, "percentual_fornecedores": 0.0})


def analisar_naturezas(filtro: FiltroDespesa | None = None) -> pd.DataFrame:
    """As 7 naturezas (30, 32, 35, 39, 40, 51, 52), mesmo com valor zero; OUTRA só se houver valor."""
    df = _resumo(filtro, ["elemento", "categoria_despesa"])
    outra = df[~df["elemento"].isin(NATUREZAS)]
    sete = _completar(df[df["elemento"].isin(NATUREZAS)].drop(columns="categoria_despesa"), "elemento", list(NATUREZAS))
    sete["categoria"] = sete["elemento"].map(NATUREZAS)
    if outra["valor_pago"].sum() > 0:
        linha = {"elemento": "OUTRA", "categoria": "OUTRA", "valor_pago": outra["valor_pago"].sum(),
                 "qtd_pagamentos": outra["qtd_pagamentos"].sum(), "qtd_empenhos": outra["qtd_empenhos"].sum(),
                 "qtd_fornecedores": outra["qtd_fornecedores"].sum()}
        sete = pd.concat([sete, pd.DataFrame([linha])], ignore_index=True)
    sete["percentual_total"] = _pct(sete["valor_pago"], pd.Series(sete["valor_pago"].sum(), index=sete.index)).fillna(0.0)
    return sete[["elemento", "categoria", "valor_pago", "percentual_total", "qtd_pagamentos", "qtd_empenhos", "qtd_fornecedores"]]


def analisar_natureza_por_porte(filtro: FiltroDespesa | None = None) -> pd.DataFrame:
    """Em cada natureza, quanto vai para cada porte. Responde: em que tipo de despesa as MPEs mais participam?"""
    df = _resumo(filtro, ["categoria_despesa", "porte"])
    grade = pd.MultiIndex.from_product([list(NATUREZAS.values()), PORTES], names=["categoria_despesa", "porte"])
    df = df.set_index(["categoria_despesa", "porte"]).reindex(grade, fill_value=0.0).reset_index()
    total = df.groupby("categoria_despesa")["valor_pago"].transform("sum")
    df["percentual_dentro_natureza"] = _pct(df["valor_pago"], total)
    return df[["categoria_despesa", "porte", "valor_pago", "percentual_dentro_natureza"]].rename(
        columns={"categoria_despesa": "categoria"})


def analisar_natureza_mpe(filtro: FiltroDespesa | None = None) -> pd.DataFrame:
    """Valor total, valor MPE e share MPE por natureza (nulo quando a natureza não teve despesa)."""
    df = _resumo(filtro, ["categoria_despesa", "classificacao_mpe"])
    resultado = _com_share_mpe(df, ["categoria_despesa"])
    resultado = _completar(resultado, "categoria_despesa", list(NATUREZAS.values()), preencher=np.nan)
    resultado[["valor_pago", "valor_mpe"]] = resultado[["valor_pago", "valor_mpe"]].fillna(0.0)
    return resultado.rename(columns={"categoria_despesa": "categoria"})


# ============================================================
# 4. ÓRGÃOS E UNIDADES (ANA-05, ANA-06)
# ============================================================

def _ranking(filtro, chaves: list[str]) -> pd.DataFrame:
    df = _resumo(filtro, [*chaves, "classificacao_mpe"])
    resultado = _com_share_mpe(df, chaves)
    resultado.insert(0, "posicao", resultado["share_mpe"].rank(ascending=False, method="min", na_option="bottom"))
    resultado = resultado.sort_values(["posicao", "valor_pago"], ascending=[True, False]).reset_index(drop=True)
    resultado["posicao"] = resultado["posicao"].astype(int)
    return resultado


def analisar_por_orgao(filtro: FiltroDespesa | None = None) -> pd.DataFrame:
    """Valor pago, share MPE e posição por órgão (secretaria). A Câmara já vem excluída pela ingestão (RN-05)."""
    resultado = _ranking(filtro, ["codigo_municipio", "codigo_orgao", "nome_orgao"])
    return resultado.rename(columns={"nome_orgao": "orgao"})


def analisar_por_unidade(filtro: FiltroDespesa | None = None) -> pd.DataFrame:
    """Mesmo recorte do órgão, uma camada abaixo. A chave é órgão + unidade."""
    resultado = _ranking(filtro, ["codigo_municipio", "codigo_orgao", "nome_orgao", "codigo_unidade", "nome_unidade"])
    return resultado.rename(columns={"nome_orgao": "orgao", "nome_unidade": "unidade"})


# ============================================================
# 5. TEMPO (ANA-07 a ANA-09)
# ============================================================

def analisar_mensal(filtro: FiltroDespesa | None = None, por: str = "porte") -> pd.DataFrame:
    """
    Valor pago por mês e grupo (porte, classificacao, natureza ou orgao), com o
    acumulado do ano. Meses sem pagamento aparecem com zero.
    """
    coluna = _dimensao(por)
    df = _resumo(filtro, ["ano_pagamento", "mes_pagamento", coluna])
    if df.empty:
        return _vazio(["ano_mes", coluna, "valor_pago", "valor_acumulado"])
    df["ano_mes"] = pd.PeriodIndex.from_fields(year=df["ano_pagamento"], month=df["mes_pagamento"], freq="M")
    meses = pd.period_range(df["ano_mes"].min(), df["ano_mes"].max(), freq="M")
    grade = pd.MultiIndex.from_product([meses, sorted(df[coluna].dropna().unique())], names=["ano_mes", coluna])
    df = df.set_index(["ano_mes", coluna])[["valor_pago"]].reindex(grade, fill_value=0.0).reset_index()
    df["valor_acumulado"] = df.groupby([coluna, df["ano_mes"].dt.year])["valor_pago"].cumsum()
    df["ano_mes"] = df["ano_mes"].astype(str)
    return df.sort_values(["ano_mes", coluna]).reset_index(drop=True)


def analisar_anual(filtro: FiltroDespesa | None = None) -> pd.DataFrame:
    """
    Por ano de pagamento: total, valor e share MPE, fornecedores e variação
    sobre o ano anterior (absoluta, % e p.p.). Ano anterior ausente ou zerado: variação nula.
    """
    df = _resumo(filtro, ["ano_pagamento", "classificacao_mpe"])
    colunas = ["ano", "valor_total", "valor_mpe", "share_mpe", "fornecedores_total", "fornecedores_mpe",
               "share_fornecedores_mpe", "variacao_valor_mpe", "variacao_percentual_valor_mpe", "variacao_pp_share_mpe"]
    if df.empty:
        return _vazio(colunas)
    ano = _com_share_mpe(df, ["ano_pagamento"]).rename(columns={"ano_pagamento": "ano", "valor_pago": "valor_total"})
    fornecedores = (
        df.groupby("ano_pagamento")["qtd_fornecedores"].sum().rename("fornecedores_total").reset_index()
        .rename(columns={"ano_pagamento": "ano"})
    )
    fornecedores_mpe = (
        df[df["classificacao_mpe"] == "MPE"].set_index("ano_pagamento")["qtd_fornecedores"]
        .rename("fornecedores_mpe").rename_axis("ano").reset_index()
    )
    resultado = ano.merge(fornecedores, on="ano").merge(fornecedores_mpe, on="ano", how="left").fillna({"fornecedores_mpe": 0})
    resultado["share_fornecedores_mpe"] = _pct(resultado["fornecedores_mpe"], resultado["fornecedores_total"])
    resultado = resultado.sort_values("ano").reset_index(drop=True)
    anterior = resultado["valor_mpe"].shift()
    resultado["variacao_valor_mpe"] = resultado["valor_mpe"] - anterior
    resultado["variacao_percentual_valor_mpe"] = resultado["variacao_valor_mpe"] / anterior.where(anterior > 0) * 100
    resultado["variacao_pp_share_mpe"] = resultado["share_mpe"].diff()
    return resultado[colunas]


def analisar_sazonalidade(filtro: FiltroDespesa | None = None) -> pd.DataFrame:
    """
    Concentração por trimestre e peso de dezembro (corrida de fim de exercício) por porte.
    indice_sazonalidade = % do trimestre / 25 x 100: 100 é a média, acima disso o trimestre é mais forte.
    Com vários anos no filtro, os meses de todos os anos são somados.
    """
    df = _resumo(filtro, ["mes_pagamento", "porte"])
    if df.empty:
        return _vazio(["porte", "trimestre", "valor_pago", "percentual_no_porte", "indice_sazonalidade", "percentual_dezembro"])
    df["trimestre"] = (df["mes_pagamento"] - 1) // 3 + 1
    total = df.groupby("porte")["valor_pago"].sum().rename("total_porte")
    dezembro = df[df["mes_pagamento"] == 12].groupby("porte")["valor_pago"].sum().rename("valor_dezembro")
    trimestres = df.groupby(["porte", "trimestre"], as_index=False)["valor_pago"].sum()
    trimestres = trimestres.join(total, on="porte").join(dezembro, on="porte").fillna({"valor_dezembro": 0.0})
    trimestres["percentual_no_porte"] = _pct(trimestres["valor_pago"], trimestres["total_porte"])
    trimestres["indice_sazonalidade"] = trimestres["percentual_no_porte"] / 25 * 100
    trimestres["percentual_dezembro"] = _pct(trimestres["valor_dezembro"], trimestres["total_porte"])
    return trimestres[["porte", "trimestre", "valor_pago", "percentual_no_porte", "indice_sazonalidade", "percentual_dezembro"]]


# ============================================================
# 6. EXECUÇÃO, PRAZO E RESTOS A PAGAR (ANA-10 a ANA-12)
# ============================================================

def analisar_execucao(filtro: FiltroDespesa | None = None, por: str = "porte") -> pd.DataFrame:
    """
    Taxa de execução (pago / empenhado) por porte, natureza ou órgão. O empenhado
    conta uma vez por empenho. Só entram empenhos com algum pagamento no recorte:
    para a taxa cheia de um exercício, filtre por exercício.
    """
    coluna = _dimensao(por)
    df = preparar_dados(filtro, ["id_empenho", coluna, "valor_pago", "valor_empenhado"])
    if df.empty:
        return _vazio(["grupo", "qtd_empenhos", "valor_empenhado", "valor_pago", "taxa_execucao"])
    empenhos = df.groupby("id_empenho", as_index=False).agg(
        grupo=(coluna, "first"), valor_empenhado=("valor_empenhado", "first"), valor_pago=("valor_pago", "sum"))
    resultado = empenhos.groupby("grupo", dropna=False, as_index=False).agg(
        qtd_empenhos=("id_empenho", "size"), valor_empenhado=("valor_empenhado", "sum"), valor_pago=("valor_pago", "sum"))
    resultado["taxa_execucao"] = _pct(resultado["valor_pago"], resultado["valor_empenhado"])
    return resultado.sort_values("valor_empenhado", ascending=False).reset_index(drop=True)


def analisar_prazo(filtro: FiltroDespesa | None = None, por: str = "porte") -> pd.DataFrame:
    """
    Dias entre a emissão do empenho e o pagamento: média, mediana (medida
    principal, robusta), p90 e quartis. Prazos negativos (dado inconsistente)
    ficam fora das medidas e aparecem em prazos_negativos e no diagnóstico.
    """
    coluna = _dimensao(por)
    df = preparar_dados(filtro, [coluna, "prazo_pagamento_dias"]).dropna(subset=["prazo_pagamento_dias"])
    colunas = ["grupo", "qtd", "media_dias", "mediana_dias", "p90_dias", "p25_dias", "p75_dias", "min_dias", "max_dias", "prazos_negativos"]
    if df.empty:
        return _vazio(colunas)
    df["prazo_pagamento_dias"] = df["prazo_pagamento_dias"].astype(float)
    negativos = df[df["prazo_pagamento_dias"] < 0].groupby(coluna).size().rename("prazos_negativos")
    validos = df[df["prazo_pagamento_dias"] >= 0].groupby(coluna, dropna=False)["prazo_pagamento_dias"]
    resultado = validos.agg(
        qtd="size", media_dias="mean", mediana_dias="median", p90_dias=lambda s: s.quantile(0.9),
        p25_dias=lambda s: s.quantile(0.25), p75_dias=lambda s: s.quantile(0.75), min_dias="min", max_dias="max",
    ).join(negativos).fillna({"prazos_negativos": 0}).reset_index().rename(columns={coluna: "grupo"})
    return resultado[colunas].sort_values("qtd", ascending=False).reset_index(drop=True)


def analisar_restos_a_pagar(filtro: FiltroDespesa | None = None) -> pd.DataFrame:
    """Pagamentos feitos em ano posterior ao exercício do empenho: valor e participação por porte."""
    df = _resumo(filtro, ["porte", "restos_a_pagar"])
    total = df.groupby("porte")["valor_pago"].sum().rename("valor_pago")
    restos = df[df["restos_a_pagar"].astype(bool)].groupby("porte")["valor_pago"].sum().rename("valor_restos")
    resultado = pd.concat([total, restos], axis=1).fillna(0.0).reset_index()
    resultado["percentual_restos"] = _pct(resultado["valor_restos"], resultado["valor_pago"])
    resultado["percentual_do_total_restos"] = _pct(
        resultado["valor_restos"], pd.Series(resultado["valor_restos"].sum(), index=resultado.index))
    return resultado


# ============================================================
# 7. FORNECEDORES E ORIGEM (ANA-13, ANA-14)
# ============================================================

def analisar_fornecedores(filtro: FiltroDespesa | None = None, top: int = 20) -> pd.DataFrame:
    """Top N fornecedores por valor pago, com o % acumulado (curva ABC / Pareto) sobre o total de todos."""
    df = _resumo(filtro, ["cnpj", "razao_social", "porte"]).sort_values("valor_pago", ascending=False)
    total = df["valor_pago"].sum()
    df["percentual_valor"] = df["valor_pago"] / total * 100 if total else 0.0
    df["percentual_acumulado"] = df["percentual_valor"].cumsum()
    df.insert(0, "posicao", range(1, len(df) + 1))
    return df.head(int(top))[["posicao", "cnpj", "razao_social", "porte", "valor_pago", "percentual_valor", "percentual_acumulado"]].reset_index(drop=True)


def analisar_natureza_fornecedores(filtro: FiltroDespesa | None = None, top: int = 10) -> pd.DataFrame:
    """Os principais fornecedores de cada natureza (base do treemap)."""
    df = _resumo(filtro, ["categoria_despesa", "cnpj", "razao_social", "classificacao_mpe"])
    df = df.sort_values(["categoria_despesa", "valor_pago"], ascending=[True, False])
    return df.groupby("categoria_despesa").head(int(top)).reset_index(drop=True).rename(columns={"categoria_despesa": "categoria"})


def _hhi(valores: pd.Series) -> float:
    """Índice Herfindahl-Hirschman, escala 0 a 10.000: soma dos (share em %) ao quadrado."""
    total = valores.sum()
    return float(((valores / total * 100) ** 2).sum()) if total else 0.0


def analisar_concentracao(filtro: FiltroDespesa | None = None) -> pd.DataFrame:
    """
    HHI, % dos 10 maiores e nº de CNPJs que somam 80% do valor, no geral e por natureza.
    Leitura do HHI: até 1.500 desconcentrado; 1.500 a 2.500 moderado; acima de 2.500 concentrado.
    """
    df = _resumo(filtro, ["categoria_despesa", "cnpj"])
    grupos = {"GERAL": df.groupby("cnpj")["valor_pago"].sum()}
    grupos.update({c: g.set_index("cnpj")["valor_pago"] for c, g in df.groupby("categoria_despesa")})
    linhas = []
    for nome, valores in grupos.items():
        ordenado = valores.sort_values(ascending=False)
        total = ordenado.sum()
        acumulado = ordenado.cumsum() / total * 100 if total else ordenado
        linhas.append({
            "grupo": nome, "qtd_fornecedores": len(ordenado), "valor_pago": total, "hhi": _hhi(ordenado),
            "cnpjs_para_80_percentual": int((acumulado < 80).sum() + 1) if total else 0,
            "percentual_top10": float(ordenado.head(10).sum() / total * 100) if total else 0.0,
        })
    return pd.DataFrame(linhas, columns=["grupo", "qtd_fornecedores", "valor_pago", "hhi", "cnpjs_para_80_percentual", "percentual_top10"])


def analisar_origem(filtro: FiltroDespesa | None = None) -> pd.DataFrame:
    """Origem dos fornecedores em 3 faixas, pelo código IBGE: LOCAL (mesmo município), CEARÁ e OUTRA UF."""
    df = _resumo(filtro, ["origem"])
    df = _completar(df, "origem", ORIGENS)
    df["percentual_valor"] = _pct(df["valor_pago"], pd.Series(df["valor_pago"].sum(), index=df.index)).fillna(0.0)
    return df[["origem", "valor_pago", "percentual_valor", "qtd_pagamentos", "qtd_fornecedores"]]


def analisar_origem_por_porte(filtro: FiltroDespesa | None = None) -> pd.DataFrame:
    """Origem x porte: onde estão as MPEs que recebem."""
    df = _resumo(filtro, ["origem", "porte"])
    grade = pd.MultiIndex.from_product([ORIGENS, PORTES], names=["origem", "porte"])
    df = df.set_index(["origem", "porte"]).reindex(grade, fill_value=0.0).reset_index()
    df["percentual_dentro_origem"] = _pct(df["valor_pago"], df.groupby("origem")["valor_pago"].transform("sum"))
    return df[["origem", "porte", "valor_pago", "percentual_dentro_origem", "qtd_fornecedores"]]


def analisar_origem_municipio(filtro: FiltroDespesa | None = None) -> pd.DataFrame:
    """Valor pago por município sede do fornecedor (código IBGE, só os do Ceará têm código)."""
    df = _resumo(filtro, ["ibge_empresa", "municipio_empresa", "uf_empresa"])
    df["percentual_valor"] = _pct(df["valor_pago"], pd.Series(df["valor_pago"].sum(), index=df.index))
    return df.sort_values("valor_pago", ascending=False).reset_index(drop=True)


def analisar_por_municipio(filtro: FiltroDespesa | None = None) -> pd.DataFrame:
    """Valor pago e share MPE por município contratante."""
    nomes = {m["codigo_municipio"]: m["nome_municipio"] for m in carregar_municipios()}
    df = _com_share_mpe(_resumo(filtro, ["codigo_municipio", "classificacao_mpe"]), ["codigo_municipio"])
    df.insert(1, "nome_municipio", df["codigo_municipio"].map(nomes))
    df["percentual_valor"] = _pct(df["valor_pago"], pd.Series(df["valor_pago"].sum(), index=df.index))
    return df.sort_values("valor_pago", ascending=False).reset_index(drop=True)


def analisar_fluxo(filtro: FiltroDespesa | None = None, top: int = 8) -> pd.DataFrame:
    """Para o Sankey: para onde vai o dinheiro de cada órgão (natureza e porte). Órgãos fora do top N viram "Outros"."""
    df = _resumo(filtro, ["nome_orgao", "categoria_despesa", "porte"])
    df["nome_orgao"] = df["nome_orgao"].fillna("Sem nome")
    maiores = df.groupby("nome_orgao")["valor_pago"].sum().nlargest(int(top)).index
    df["nome_orgao"] = df["nome_orgao"].where(df["nome_orgao"].isin(maiores), "Outros")
    return df.groupby(["nome_orgao", "categoria_despesa", "porte"], as_index=False)["valor_pago"].sum().rename(
        columns={"nome_orgao": "orgao", "categoria_despesa": "categoria"})


def analisar_natureza_ano(filtro: FiltroDespesa | None = None) -> pd.DataFrame:
    """Valor pago às MPEs por ano e natureza (base do waterfall da variação anual)."""
    base = dict(filtro.__dict__) if filtro else {}
    base["classificacoes"] = ["MPE"]
    df = _resumo(FiltroDespesa(**base), ["ano_pagamento", "categoria_despesa"])
    return df[["ano_pagamento", "categoria_despesa", "valor_pago"]].rename(
        columns={"ano_pagamento": "ano", "categoria_despesa": "categoria", "valor_pago": "valor_mpe"})


# ============================================================
# 8. SETOR, RENOVAÇÃO E PERFIL (ANA-15 a ANA-17)
# ============================================================

def analisar_setor(filtro: FiltroDespesa | None = None) -> pd.DataFrame:
    """Valor pago por divisão da CNAE (2 dígitos do cnae_principal) e porte."""
    df = _resumo(filtro, ["cnae_divisao", "porte"])
    df["cnae_divisao"] = df["cnae_divisao"].fillna("NÃO INFORMADO")
    df["nome_divisao"] = df["cnae_divisao"].map(CNAE_DIVISOES).fillna("Não informado")
    df["percentual_valor"] = _pct(df["valor_pago"], pd.Series(df["valor_pago"].sum(), index=df.index))
    return df[["cnae_divisao", "nome_divisao", "porte", "valor_pago", "percentual_valor", "qtd_fornecedores"]].sort_values(
        "valor_pago", ascending=False).reset_index(drop=True)


def analisar_novos_fornecedores(filtro: FiltroDespesa | None = None) -> pd.DataFrame:
    """
    Por ano e porte: fornecedores pagos, novos (primeira aparição na base) e
    retidos (pagos no ano anterior e neste). Olha todos os anos que os demais
    filtros deixam passar: só o filtro de período recorta o resultado. Exige 2 anos de pagamento.
    """
    filtro = filtro or FiltroDespesa()
    colunas = ["ano", "porte", "fornecedores", "novos", "retidos", "base_anterior", "taxa_retencao"]
    historico = _resumo(replace(filtro, data_inicio=None, data_fim=None), ["ano_pagamento", "cnpj", "porte"])
    if historico["ano_pagamento"].nunique() < 2:
        return _vazio(colunas, "Exige pelo menos 2 exercícios carregados.")
    primeiro_ano = historico.groupby("cnpj")["ano_pagamento"].min().rename("primeiro_ano")
    historico = historico.join(primeiro_ano, on="cnpj")
    anos = sorted(historico["ano_pagamento"].unique())
    linhas = []
    for ano in anos[1:]:
        atual = historico[historico["ano_pagamento"] == ano]
        anteriores = set(historico[historico["ano_pagamento"] == ano - 1]["cnpj"])
        for porte, grupo in atual.groupby("porte"):
            base_anterior = historico[(historico["ano_pagamento"] == ano - 1) & (historico["porte"] == porte)]["cnpj"]
            retidos = len(set(grupo["cnpj"]) & anteriores & set(base_anterior))
            linhas.append({
                "ano": int(ano), "porte": porte, "fornecedores": len(grupo), "novos": int((grupo["primeiro_ano"] == ano).sum()),
                "retidos": retidos, "base_anterior": len(base_anterior),
                "taxa_retencao": retidos / len(base_anterior) * 100 if len(base_anterior) else None,
            })
    resultado = pd.DataFrame(linhas, columns=colunas)
    inicio, fim = filtro.data_inicio, filtro.data_fim
    if inicio:
        resultado = resultado[resultado["ano"] >= date.fromisoformat(str(inicio)[:10]).year]
    if fim:
        resultado = resultado[resultado["ano"] <= date.fromisoformat(str(fim)[:10]).year]
    return resultado.reset_index(drop=True)


def analisar_perfil_mpe(filtro: FiltroDespesa | None = None) -> pd.DataFrame:
    """
    Perfil das MPEs pagas: idade da empresa quando recebeu o primeiro pagamento
    do recorte (<1, 1-3, 3-5, 5-10, >10 anos) e optantes do Simples e do MEI.
    """
    colunas = ["dimensao", "categoria", "fornecedores", "percentual_fornecedores"]
    base = dict(filtro.__dict__) if filtro else {}
    base["classificacoes"] = ["MPE"]
    df = preparar_dados(FiltroDespesa(**base), ["cnpj", "data_pagamento", "data_inicio_atividade"])
    if df.empty:
        return _vazio(colunas)
    fornecedores = df.groupby("cnpj", as_index=False).agg(
        primeiro_pagamento=("data_pagamento", "min"), inicio=("data_inicio_atividade", "first"))
    anos = (pd.to_datetime(fornecedores["primeiro_pagamento"]) - pd.to_datetime(fornecedores["inicio"])).dt.days / 365.25
    fornecedores["idade"] = [_faixa(a, FAIXAS_IDADE, ate_incluso=False) if pd.notna(a) else "Não informado" for a in anos]
    cadastro = get_empresas(fornecedores["cnpj"].tolist())[["cnpj", "opcao_simples", "opcao_mei"]]
    fornecedores = fornecedores.merge(cadastro, on="cnpj", how="left")
    rotulo = lambda v: "Não informado" if pd.isna(v) else ("Sim" if v else "Não")  # noqa: E731
    fornecedores["simples"] = fornecedores["opcao_simples"].map(rotulo)
    fornecedores["mei"] = fornecedores["opcao_mei"].map(rotulo)
    linhas = []
    for dimensao in ("idade", "simples", "mei"):
        contagem = fornecedores.groupby(dimensao).size()
        linhas += [{"dimensao": dimensao, "categoria": c, "fornecedores": int(n),
                    "percentual_fornecedores": n / len(fornecedores) * 100} for c, n in contagem.items()]
    return pd.DataFrame(linhas, columns=colunas)


# ============================================================
# 9. VALOR, ESTORNOS, ALERTAS E FUNÇÃO (ANA-18 a ANA-21)
# ============================================================

def analisar_faixas_valor(filtro: FiltroDespesa | None = None) -> pd.DataFrame:
    """Empenhos por faixa de valor e porte; destaca a faixa até R$ 80 mil (referência da LC 123/2006)."""
    df = preparar_dados(filtro, ["id_empenho", "porte", "valor_empenhado", "valor_pago"])
    ordem = [nome for _, nome in FAIXAS_EMPENHO]
    colunas = ["faixa", "porte", "qtd_empenhos", "valor_empenhado", "valor_pago", "ate_80_mil"]
    if df.empty:
        return _vazio(colunas)
    empenhos = df.groupby("id_empenho", as_index=False).agg(
        porte=("porte", "first"), valor_empenhado=("valor_empenhado", "first"), valor_pago=("valor_pago", "sum"))
    empenhos["faixa"] = empenhos["valor_empenhado"].map(lambda v: _faixa(v, FAIXAS_EMPENHO))
    resultado = empenhos.groupby(["faixa", "porte"], as_index=False).agg(
        qtd_empenhos=("id_empenho", "size"), valor_empenhado=("valor_empenhado", "sum"), valor_pago=("valor_pago", "sum"))
    resultado["faixa"] = pd.Categorical(resultado["faixa"], ordem, ordered=True)
    resultado = resultado.sort_values(["faixa", "porte"]).reset_index(drop=True)
    resultado["ate_80_mil"] = resultado["faixa"].isin(ordem[:3])
    resultado["faixa"] = resultado["faixa"].astype(str)
    return resultado[colunas]


def analisar_estornos(filtro: FiltroDespesa | None = None, por: str = "porte") -> pd.DataFrame:
    """Quantidade e valor estornado e taxa de estorno (estornado / pago bruto) por porte ou natureza."""
    coluna = _dimensao(por)
    if coluna not in ("porte", "categoria_despesa"):
        raise ValueError("estornos aceita por=porte ou por=natureza")
    estornados = _flt(resumir_pagamentos([coluna], filtro, estornado=True)).rename(
        columns={"valor_pago": "valor_estornado", "quantidade_pagamentos": "qtd_estornos"})
    liquidos = _flt(resumir_pagamentos([coluna], filtro, estornado=False))[[coluna, "valor_pago"]].rename(
        columns={"valor_pago": "valor_liquido"})
    resultado = liquidos.merge(estornados[[coluna, "qtd_estornos", "valor_estornado"]], on=coluna, how="outer").fillna(0.0)
    resultado["valor_pago_bruto"] = resultado["valor_liquido"] + resultado["valor_estornado"]
    resultado["taxa_estorno"] = _pct(resultado["valor_estornado"], resultado["valor_pago_bruto"])
    return resultado.rename(columns={coluna: "grupo"})


def listar_alertas(filtro: FiltroDespesa | None = None) -> pd.DataFrame:
    """
    Indícios para revisão humana (não conclusões): pagamentos a CNPJ com situação
    cadastral atual diferente de ATIVA e empresas abertas depois da emissão do
    empenho. A situação é a ATUAL, não a da data do pagamento. Sem dados de sócios.
    """
    colunas = ["tipo", "cnpj", "razao_social", "porte", "situacao_cadastral", "data_inicio_atividade", "qtd_pagamentos", "valor_pago", "observacao"]
    df = preparar_dados(filtro, ["id_pagamento", "cnpj", "razao_social", "porte", "data_emissao_empenho",
                                 "data_inicio_atividade", "valor_pago"])
    if df.empty:
        return _vazio(colunas)
    situacao = get_empresas(df["cnpj"].unique().tolist())[["cnpj", "situacao_cadastral"]]
    df = df.merge(situacao, on="cnpj", how="left")
    aviso = "Indício, não conclusão. A situação cadastral é a atual (OpenCNPJ), não a da data do pagamento."
    regras = {
        "situacao_cadastral_atual_nao_ativa": df["situacao_cadastral"].notna() & (df["situacao_cadastral"] != "ATIVA"),
        "empresa_aberta_apos_empenho": df["data_inicio_atividade"].notna() & (df["data_inicio_atividade"] > df["data_emissao_empenho"]),
    }
    linhas = []
    for tipo, mascara in regras.items():
        grupo = df[mascara].groupby(["cnpj", "razao_social", "porte", "situacao_cadastral", "data_inicio_atividade"], dropna=False)
        resumo = grupo.agg(qtd_pagamentos=("id_pagamento", "size"), valor_pago=("valor_pago", "sum")).reset_index()
        resumo.insert(0, "tipo", tipo)
        linhas.append(resumo)
    resultado = pd.concat(linhas, ignore_index=True) if linhas else _vazio(colunas)
    resultado["observacao"] = aviso
    return resultado.reindex(columns=colunas).sort_values("valor_pago", ascending=False).reset_index(drop=True)


def analisar_funcao(filtro: FiltroDespesa | None = None) -> pd.DataFrame:
    """Valor e share MPE por função de governo (saúde, educação, obras...), lida dos empenhos."""
    df = _flt(resumir_pagamentos(["codigo_funcao", "classificacao_mpe"], filtro))
    colunas = ["codigo_funcao", "funcao", "valor_pago", "valor_mpe", "share_mpe"]
    if df.empty:
        return _vazio(colunas)
    resultado = _com_share_mpe(df, ["codigo_funcao"])
    resultado["funcao"] = resultado["codigo_funcao"].map(FUNCOES).fillna("Não informada")
    return resultado[colunas].sort_values("valor_pago", ascending=False).reset_index(drop=True)


# ============================================================
# 10. DIAGNÓSTICO DE QUALIDADE (ANA-22)
# ============================================================

def gerar_diagnostico(filtro: FiltroDespesa | None = None) -> pd.DataFrame:
    """
    Qualidade da base lida do banco: cobertura da carga por mês, relatórios da
    limpeza (órfãos e divergências de estorno), pendências cadastrais e % do
    valor com porte desconhecido.
    """
    filtro = filtro or FiltroDespesa()
    portes = _resumo(filtro, ["porte"])
    total = portes["valor_pago"].sum()
    desconhecido = portes.loc[portes["porte"] == "NÃO INFORMADO", "valor_pago"].sum()
    controle = get_controle_ingestao(filtro.municipio)
    relatorios = get_ultimos_relatorios(filtro.municipio)
    prazos = preparar_dados(filtro, ["prazo_pagamento_dias"])["prazo_pagamento_dias"]
    indicadores = {
        "pagamentos no recorte": int(portes["qtd_pagamentos"].sum()),
        "valor pago no recorte (R$)": float(total),
        "% do valor com porte desconhecido": float(percentual(desconhecido, total)),
        "empresas com cadastro pendente": len(get_pendencias_cadastrais()),
        "meses carregados": int(controle["status"].isin(["concluido", "parcial"]).sum()),
        "meses sem dados": int((controle["status"] == "sem_dados").sum()),
        "meses com falha": int((controle["status"] == "falhou").sum()),
        "meses em andamento": int((controle["status"] == "em_andamento").sum()),
        "relatórios de limpeza reprovados": int((~relatorios["aprovado"]).sum()) if len(relatorios) else 0,
        "pagamentos órfãos (último relatório de cada mês)": int(relatorios["quantidade_pagamentos_orfaos"].fillna(0).sum()),
        "divergências de estorno (último relatório de cada mês)": int(relatorios["quantidade_divergencias_estorno"].fillna(0).sum()),
        "pagamentos com prazo negativo": int((prazos.dropna().astype(float) < 0).sum()),
    }
    return pd.DataFrame({"indicador": list(indicadores), "valor": pd.Series(list(indicadores.values()), dtype=object)})


# ============================================================
# 11. REGISTRO E EXECUÇÃO
# ============================================================

ANALISES = {
    "porte": analisar_por_porte,
    "natureza": analisar_naturezas,
    "natureza-porte": analisar_natureza_por_porte,
    "natureza-mpe": analisar_natureza_mpe,
    "natureza-ano": analisar_natureza_ano,
    "fluxo": analisar_fluxo,
    "orgao": analisar_por_orgao,
    "unidade": analisar_por_unidade,
    "mensal": analisar_mensal,
    "anual": analisar_anual,
    "sazonalidade": analisar_sazonalidade,
    "execucao": analisar_execucao,
    "prazo": analisar_prazo,
    "restos-a-pagar": analisar_restos_a_pagar,
    "fornecedores": analisar_fornecedores,
    "natureza-fornecedores": analisar_natureza_fornecedores,
    "concentracao": analisar_concentracao,
    "origem": analisar_origem,
    "origem-por-porte": analisar_origem_por_porte,
    "origem-municipio": analisar_origem_municipio,
    "municipio": analisar_por_municipio,
    "setor": analisar_setor,
    "novos-fornecedores": analisar_novos_fornecedores,
    "perfil-mpe": analisar_perfil_mpe,
    "faixas-valor": analisar_faixas_valor,
    "estornos": analisar_estornos,
    "alertas": listar_alertas,
    "funcao": analisar_funcao,
    "diagnostico": gerar_diagnostico,
}

# Documentação das análises para a API (/docs): grupo da seção, colunas devolvidas e valores aceitos
# em `por`. Um teste confere se `colunas` bate com o que cada análise realmente devolve.
POR_4 = ["porte", "classificacao", "natureza", "orgao"]
INFO = {
    "porte": {"grupo": "Panorama", "por": ["porte", "classificacao"],
              "colunas": ["porte", "valor_pago", "qtd_pagamentos", "qtd_empenhos", "qtd_fornecedores", "percentual_valor", "percentual_fornecedores"],
              "obs": "Com por=classificacao a primeira coluna se chama classificacao_mpe (MPE, OUTROS, NÃO INFORMADO)."},
    "natureza": {"grupo": "Panorama", "colunas": ["elemento", "categoria", "valor_pago", "percentual_total", "qtd_pagamentos", "qtd_empenhos", "qtd_fornecedores"]},
    "natureza-porte": {"grupo": "Panorama", "colunas": ["categoria", "porte", "valor_pago", "percentual_dentro_natureza"]},
    "natureza-mpe": {"grupo": "Panorama", "colunas": ["categoria", "valor_pago", "valor_mpe", "share_mpe"]},
    "municipio": {"grupo": "Panorama", "colunas": ["codigo_municipio", "nome_municipio", "valor_pago", "valor_mpe", "share_mpe", "percentual_valor"]},
    "funcao": {"grupo": "Panorama", "colunas": ["codigo_funcao", "funcao", "valor_pago", "valor_mpe", "share_mpe"]},
    "orgao": {"grupo": "Órgãos", "colunas": ["posicao", "codigo_municipio", "codigo_orgao", "orgao", "valor_pago", "valor_mpe", "share_mpe"]},
    "unidade": {"grupo": "Órgãos", "colunas": ["posicao", "codigo_municipio", "codigo_orgao", "orgao", "codigo_unidade", "unidade", "valor_pago", "valor_mpe", "share_mpe"]},
    "fluxo": {"grupo": "Órgãos", "colunas": ["orgao", "categoria", "porte", "valor_pago"]},
    "mensal": {"grupo": "Tempo", "por": POR_4,
               "colunas": ["ano_mes", "porte", "valor_pago", "valor_acumulado"],
               "obs": "A 2ª coluna leva o nome da dimensão pedida em `por`: porte, classificacao_mpe, categoria_despesa ou nome_orgao."},
    "anual": {"grupo": "Tempo", "colunas": ["ano", "valor_total", "valor_mpe", "share_mpe", "fornecedores_total", "fornecedores_mpe", "share_fornecedores_mpe", "variacao_valor_mpe", "variacao_percentual_valor_mpe", "variacao_pp_share_mpe"]},
    "sazonalidade": {"grupo": "Tempo", "colunas": ["porte", "trimestre", "valor_pago", "percentual_no_porte", "indice_sazonalidade", "percentual_dezembro"]},
    "natureza-ano": {"grupo": "Tempo", "colunas": ["ano", "categoria", "valor_mpe"]},
    "execucao": {"grupo": "Execução e prazos", "por": POR_4, "colunas": ["grupo", "qtd_empenhos", "valor_empenhado", "valor_pago", "taxa_execucao"]},
    "prazo": {"grupo": "Execução e prazos", "por": POR_4, "colunas": ["grupo", "qtd", "media_dias", "mediana_dias", "p90_dias", "p25_dias", "p75_dias", "min_dias", "max_dias", "prazos_negativos"]},
    "restos-a-pagar": {"grupo": "Execução e prazos", "colunas": ["porte", "valor_pago", "valor_restos", "percentual_restos", "percentual_do_total_restos"]},
    "estornos": {"grupo": "Execução e prazos", "por": ["porte", "natureza"], "colunas": ["grupo", "valor_liquido", "qtd_estornos", "valor_estornado", "valor_pago_bruto", "taxa_estorno"]},
    "faixas-valor": {"grupo": "Execução e prazos", "colunas": ["faixa", "porte", "qtd_empenhos", "valor_empenhado", "valor_pago", "ate_80_mil"]},
    "fornecedores": {"grupo": "Fornecedores", "colunas": ["posicao", "cnpj", "razao_social", "porte", "valor_pago", "percentual_valor", "percentual_acumulado"]},
    "natureza-fornecedores": {"grupo": "Fornecedores", "colunas": ["categoria", "cnpj", "razao_social", "classificacao_mpe", "valor_pago", "qtd_pagamentos", "qtd_empenhos", "qtd_fornecedores"]},
    "concentracao": {"grupo": "Fornecedores", "colunas": ["grupo", "qtd_fornecedores", "valor_pago", "hhi", "cnpjs_para_80_percentual", "percentual_top10"]},
    "novos-fornecedores": {"grupo": "Fornecedores", "colunas": ["ano", "porte", "fornecedores", "novos", "retidos", "base_anterior", "taxa_retencao"],
                           "obs": "Exige 2 anos de pagamento; com menos, devolve lista vazia e o aviso no cabeçalho X-Aviso."},
    "perfil-mpe": {"grupo": "Fornecedores", "colunas": ["dimensao", "categoria", "fornecedores", "percentual_fornecedores"]},
    "setor": {"grupo": "Fornecedores", "colunas": ["cnae_divisao", "nome_divisao", "porte", "valor_pago", "percentual_valor", "qtd_fornecedores"]},
    "origem": {"grupo": "Origem geográfica", "colunas": ["origem", "valor_pago", "percentual_valor", "qtd_pagamentos", "qtd_fornecedores"]},
    "origem-por-porte": {"grupo": "Origem geográfica", "colunas": ["origem", "porte", "valor_pago", "percentual_dentro_origem", "qtd_fornecedores"]},
    "origem-municipio": {"grupo": "Origem geográfica", "colunas": ["ibge_empresa", "municipio_empresa", "uf_empresa", "valor_pago", "qtd_pagamentos", "qtd_empenhos", "qtd_fornecedores", "percentual_valor"]},
    "alertas": {"grupo": "Qualidade e conformidade", "colunas": ["tipo", "cnpj", "razao_social", "porte", "situacao_cadastral", "data_inicio_atividade", "qtd_pagamentos", "valor_pago", "observacao"]},
    "diagnostico": {"grupo": "Qualidade e conformidade", "colunas": ["indicador", "valor"],
                    "obs": "Funciona mesmo sem despesas no recorte (mostra a cobertura da carga, relatórios da limpeza e pendências)."},
}

# O que cada coluna significa (as que não aparecem aqui são autoexplicativas).
GLOSSARIO = {
    "valor_pago": "R$ efetivamente pago (pagamentos líquidos, sem estornados).",
    "valor_empenhado": "R$ empenhado, contado uma vez por empenho.",
    "valor_mpe": "R$ pago a MPEs (ME + EPP + MEI).",
    "valor_total": "R$ pago no total do ano.",
    "valor_acumulado": "R$ acumulado no ano até o mês (recomeça em janeiro).",
    "share_mpe": "% do valor pago que foi para MPEs (0 a 100; nulo quando não houve despesa).",
    "qtd_pagamentos": "Quantidade de pagamentos.",
    "qtd_empenhos": "Quantidade de empenhos distintos.",
    "qtd_fornecedores": "Quantidade de CNPJs distintos pagos.",
    "percentual_valor": "% do valor pago do recorte.",
    "percentual_fornecedores": "% dos fornecedores do recorte.",
    "porte": "ME, EPP, DEMAIS ou NÃO INFORMADO (cadastro atual do OpenCNPJ).",
    "classificacao_mpe": "MPE (ME, EPP ou MEI), OUTROS (Demais) ou NÃO INFORMADO.",
    "categoria": "Natureza da despesa (uma das 7: elementos 30, 32, 35, 39, 40, 51, 52).",
    "origem": "LOCAL (mesmo município), CEARÁ, OUTRA UF ou NÃO INFORMADO.",
    "posicao": "Posição no ranking (1 = maior).",
    "taxa_execucao": "% pago sobre o empenhado.",
    "mediana_dias": "Mediana dos dias entre o empenho e o pagamento (medida principal).",
    "hhi": "Índice de concentração de fornecedores, de 0 a 10.000 (acima de 2.500 = concentrado).",
    "taxa_estorno": "% estornado sobre o pago bruto.",
    "ano_mes": "AAAA-MM (mês do pagamento).",
    "ano": "Ano do pagamento.",
    "grupo": "Valor da dimensão pedida (porte, natureza, órgão...).",
}

# Nomes antigos que continuam respondendo (agora com o conteúdo da nova base).
ALIASES = {"mpe-anual": "anual"}


def _contagens_inteiras(df: pd.DataFrame) -> pd.DataFrame:
    """Quantidades saem como inteiros (os merges e preenchimentos com zero as deixam float)."""
    for coluna in df.columns:
        if coluna.startswith(("qtd_", "fornecedores", "novos", "retidos", "base_anterior")) and pd.api.types.is_numeric_dtype(df[coluna]) and not df[coluna].isna().any():
            df[coluna] = df[coluna].astype("int64")
    return df


def executar_analise(nome: str, filtro: FiltroDespesa | None = None, **parametros) -> pd.DataFrame:
    """Roda uma análise pelo nome; KeyError se não existir, ValueError se o parâmetro for inválido."""
    nome = ALIASES.get(nome, nome)
    return _contagens_inteiras(ANALISES[nome](filtro, **parametros))


def executar_analises(filtro: FiltroDespesa | None = None, nomes: list[str] | None = None) -> dict[str, pd.DataFrame]:
    """Roda várias (ou todas) as análises com os parâmetros padrão."""
    return {nome: executar_analise(nome, filtro) for nome in (nomes or ANALISES)}


if __name__ == "__main__":
    pd.set_option("display.width", 200)
    pd.set_option("display.max_columns", 20)
    for nome_analise, resultado in executar_analises(FiltroDespesa()).items():
        print(f"=== {nome_analise} ===")
        print(resultado.head(8))
        print()
