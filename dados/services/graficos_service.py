import json
from pathlib import Path

import pandas as pd
from fastapi import HTTPException

from database.get_db import get_itens_com_empresa, get_dotacoes
from analise.analise import analisar_me_epp


def obter_grafico_porte(
    municipio_codigo: str,
    ano: int,
):
    """
    Obtém a distribuição financeira por porte da empresa
    para um município e ano.

    Categorias:
        - ME
        - EPP
        - Outros
    """

    # ========================================================
    # 1. BUSCA OS DADOS
    # ========================================================

    try:
        df = get_itens_com_empresa()

    except Exception:
        raise HTTPException(
            status_code=500,
            detail="Erro ao consultar o banco de dados.",
        )

    # ========================================================
    # 2. VERIFICA A COLUNA DO MUNICÍPIO
    # ========================================================

    if "codigo_municipio" not in df.columns:

        raise HTTPException(
            status_code=500,
            detail=(
                "A coluna codigo_municipio "
                "não está disponível nos dados."
            ),
        )

    # ========================================================
    # 3. VERIFICA SE O MUNICÍPIO EXISTE
    # ========================================================

    municipios = (
        df["codigo_municipio"]
        .astype(str)
        .str.strip()
    )

    if str(municipio_codigo) not in municipios.values:

        raise HTTPException(
            status_code=404,
            detail="Município não encontrado.",
        )

    # ========================================================
    # 4. CONVERTE A DATA
    # ========================================================

    df["data_licitacao"] = pd.to_datetime(
        df["data_licitacao"],
        errors="coerce",
    )

    # ========================================================
    # 5. FILTRA MUNICÍPIO + ANO
    # ========================================================

    df = df[
        (
            df["codigo_municipio"]
            .astype(str)
            .str.strip()
            == str(municipio_codigo)
        )
        &
        (
            df["data_licitacao"].dt.year
            == int(ano)
        )
    ].copy()

    # ========================================================
    # 6. VERIFICA SE EXISTEM DADOS
    # ========================================================

    if df.empty:

        raise HTTPException(
            status_code=404,
            detail=(
                "Não existem dados para o município "
                "e ano informados."
            ),
        )

    # ========================================================
    # 7. VERIFICA A COLUNA DE PORTE
    # ========================================================

    if "porte_empresa" not in df.columns:

        raise HTTPException(
            status_code=500,
            detail=(
                "A coluna porte_empresa "
                "não está disponível nos dados."
            ),
        )

    # ========================================================
    # 8. PREPARA OS VALORES
    # ========================================================

    df["valor_vencedor"] = pd.to_numeric(
        df["valor_vencedor"],
        errors="coerce",
    ).fillna(0)

    df["porte_empresa"] = (
        df["porte_empresa"]
        .fillna("OUTROS")
        .astype(str)
        .str.strip()
        .str.upper()
    )

    # ========================================================
    # 9. PADRONIZA AS CATEGORIAS
    # ========================================================

    df["categoria"] = "Outros"

    # Microempresa
    df.loc[
        df["porte_empresa"].isin(
            [
                "ME",
                "MICROEMPRESA",
            ]
        ),
        "categoria",
    ] = "ME"

    # Empresa de Pequeno Porte
    df.loc[
        df["porte_empresa"].isin(
            [
                "EPP",
                "EMPRESA DE PEQUENO PORTE",
            ]
        ),
        "categoria",
    ] = "EPP"

    # ========================================================
    # 10. AGRUPA OS VALORES
    # ========================================================

    resultado = (
        df.groupby(
            "categoria",
            as_index=False,
        )["valor_vencedor"]
        .sum()
        .rename(
            columns={
                "valor_vencedor": "valor",
            }
        )
    )

    # ========================================================
    # 11. CALCULA O TOTAL
    # ========================================================

    valor_total = resultado["valor"].sum()

    # ========================================================
    # 12. CALCULA A PARTICIPAÇÃO
    # ========================================================

    if valor_total > 0:

        resultado["percentual"] = (
            resultado["valor"]
            / valor_total
            * 100
        )

    else:

        resultado["percentual"] = 0.0

    # ========================================================
    # 13. MONTA A RESPOSTA
    # ========================================================

    return {
        "municipio_codigo": str(municipio_codigo),
        "ano": int(ano),
        "dados": [
            {
                "categoria": row["categoria"],
                "valor": float(row["valor"]),
                "percentual": float(row["percentual"]),
            }
            for _, row in resultado.iterrows()
        ],
    }


def obter_grafico_origem(
    municipio_codigo: str,
    ano: int,
):
    """
    Obtém a distribuição dos valores por origem
    das empresas vencedoras.
    """

    # Busca os itens junto com os dados das empresas
    try:
        df = get_itens_com_empresa()
    except Exception:
        raise HTTPException(
            status_code=500,
            detail="Erro ao consultar o banco de dados.",
        )

    # Adapta o nome da coluna do município
    df = df.rename(
        columns={
            "codigo_municipio": "municipio_codigo",
        }
    )

    # Verifica se o município existe
    municipios = df["municipio_codigo"].astype(str)

    if str(municipio_codigo) not in municipios.values:
        raise HTTPException(
            status_code=404,
            detail="Município não encontrado.",
        )

    # Converte a data
    df["data_licitacao"] = pd.to_datetime(
        df["data_licitacao"],
        errors="coerce",
    )

    # Filtra município e ano
    df = df[
        (df["municipio_codigo"].astype(str) == str(municipio_codigo))
        & (df["data_licitacao"].dt.year == ano)
    ].copy()

    if df.empty:
        raise HTTPException(
            status_code=404,
            detail="Não existem dados para o município e ano informados.",
        )

    # Evita duplicidade dos itens
    df = df.drop_duplicates(
        subset=["id_item"]
    )

    # Converte o valor vencedor para número
    df["valor_vencedor"] = pd.to_numeric(
        df["valor_vencedor"],
        errors="coerce",
    ).fillna(0)

    # Padroniza município da empresa
    df["municipio_empresa"] = (
        df["municipio"]
        .fillna("")
        .astype(str)
        .str.upper()
        .str.strip()
    )

    # Carrega os municípios
    municipios_path = (
        Path(__file__).resolve().parents[1]
        / "municipios.json"
    )

    with open(
        municipios_path,
        "r",
        encoding="utf-8",
    ) as arquivo:
        municipios_data = json.load(arquivo)

    # Encontra o nome do município pelo código
    nome_municipio = None

    for municipio in municipios_data["elements"]:
        if str(municipio["codigo_municipio"]) == str(municipio_codigo):
            nome_municipio = municipio["nome_municipio"]
            break

    if nome_municipio is None:
        raise HTTPException(
            status_code=404,
            detail="Município não encontrado.",
        )

    # Padroniza município contratante
    municipio_contratante = (
        str(nome_municipio)
        .upper()
        .strip()
    )

    # Padroniza UF
    df["uf"] = (
        df["uf"]
        .fillna("")
        .astype(str)
        .str.upper()
        .str.strip()
    )

    # Classificação oficial da origem
    df["origem"] = "Fora do Ceará"

    df.loc[
        df["uf"] == "CE",
        "origem"
    ] = "Outro município do Ceará"

    df.loc[
        (df["uf"] == "CE")
        & (
            df["municipio_empresa"]
            == municipio_contratante
        ),
        "origem"
    ] = "Próprio município"

    # Soma os valores por origem
    resultado = (
        df.groupby(
            "origem",
            as_index=False,
        )["valor_vencedor"]
        .sum()
        .rename(
            columns={
                "valor_vencedor": "valor",
            }
        )
    )

    # Calcula o total
    valor_total = resultado["valor"].sum()

    # Calcula os percentuais
    resultado["percentual"] = (
        resultado["valor"] / valor_total * 100
        if valor_total > 0
        else 0
    )

    return {
        "municipio_codigo": municipio_codigo,
        "ano": ano,
        "dados": [
            {
                "categoria": row["origem"],
                "valor": float(row["valor"]),
                "percentual": float(row["percentual"]),
            }
            for _, row in resultado.iterrows()
        ],
    }


def obter_grafico_natureza_despesa(
    municipio_codigo: str,
    ano: int,
):
    """
    Obtém a distribuição dos valores por natureza da despesa
    para um município e ano.
    """

    # Busca as dotações do banco
    try:
        df = get_dotacoes()
    except Exception:
        raise HTTPException(
            status_code=500,
            detail="Erro ao consultar o banco de dados.",
        )

    # Verifica se o município existe
    municipios = df["codigo_municipio"].astype(str)

    if str(municipio_codigo) not in municipios.values:
        raise HTTPException(
            status_code=404,
            detail="Município não encontrado.",
        )

    # Filtra município e ano do orçamento
    df = df[
        (df["codigo_municipio"].astype(str) == str(municipio_codigo))
        & (df["exercicio_orcamento"] == ano)
    ].copy()

    if df.empty:
        raise HTTPException(
            status_code=404,
            detail="Não existem dados para o município e ano informados.",
        )

    # Verifica se a coluna existe
    if "categoria_despesa" not in df.columns:
        raise HTTPException(
            status_code=500,
            detail="A coluna categoria_despesa não está disponível nos dados.",
        )

    # Converte o valor da dotação para número
    df["valor_dotacao"] = pd.to_numeric(
        df["valor_dotacao"],
        errors="coerce",
    ).fillna(0)

    # Preenche categorias vazias
    df["categoria_despesa"] = (
        df["categoria_despesa"]
        .fillna("Não informado")
        .astype(str)
        .str.strip()
    )

    # Soma os valores por categoria de despesa
    resultado = (
        df.groupby(
            "categoria_despesa",
            as_index=False,
        )["valor_dotacao"]
        .sum()
        .rename(
            columns={
                "categoria_despesa": "categoria",
                "valor_dotacao": "valor",
            }
        )
    )

    # Calcula o valor total
    valor_total = resultado["valor"].sum()

    # Calcula os percentuais
    resultado["percentual"] = (
        resultado["valor"] / valor_total * 100
        if valor_total > 0
        else 0
    )

    return {
        "municipio_codigo": municipio_codigo,
        "ano": ano,
        "dados": [
            {
                "categoria": row["categoria"],
                "valor": float(row["valor"]),
                "percentual": float(row["percentual"]),
            }
            for _, row in resultado.iterrows()
        ],
    }