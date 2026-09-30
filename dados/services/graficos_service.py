import pandas as pd

from fastapi import HTTPException

from database.get_db import get_itens_com_empresa
from analise.analise import analisar_me_epp


def obter_grafico_porte(
    municipio_codigo: str,
    ano: int,
):
    """
    Obtém a distribuição das empresas por porte
    para um município e ano.
    """

    # Busca os itens junto com os dados das empresas
    df = get_itens_com_empresa()

    # Adapta os nomes das colunas do banco
    df = df.rename(
        columns={
            "codigo_municipio": "municipio_codigo",
            "porte_empresa": "porte",
        }
    )

    # Verifica se o município existe nos dados
    municipios = df["municipio_codigo"].astype(str)

    if str(municipio_codigo) not in municipios.values:
        raise HTTPException(
            status_code=404,
            detail="Município não encontrado.",
        )

    # Converte a data para identificar o ano dos registros
    df["data_licitacao"] = pd.to_datetime(
        df["data_licitacao"],
        errors="coerce",
    )

    # Verifica se existem registros para o município e ano
    registros_ano = df[
        (df["municipio_codigo"].astype(str) == str(municipio_codigo))
        & (df["data_licitacao"].dt.year == ano)
    ]

    if registros_ano.empty:
        raise HTTPException(
            status_code=404,
            detail="Não existem dados para o município e ano informados.",
        )

    # Executa a análise para o município e ano informados
    analise = analisar_me_epp(
        df,
        municipio_codigo=municipio_codigo,
        ano_inicio=ano,
    )

    return {
        "municipio_codigo": municipio_codigo,
        "ano": ano,
        "dados": [
            {
                "categoria": "ME",
                "quantidade": analise["micro_empresas"],
                "percentual": analise["percentual_me"],
            },
            {
                "categoria": "EPP",
                "quantidade": analise["pequenas_empresas"],
                "percentual": analise["percentual_epp"],
            },
            {
                "categoria": "Outros",
                "quantidade": analise["demais_empresas"],
                "percentual": (
                    analise["demais_empresas"]
                    / analise["total_empresas"] * 100
                    if analise["total_empresas"] > 0
                    else 0
                ),
            },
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
    df = get_itens_com_empresa()

    # Adapta o nome da coluna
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

    # Converte o valor vencedor para número
    df["valor_vencedor"] = pd.to_numeric(
        df["valor_vencedor"],
        errors="coerce",
    ).fillna(0)

    # Classifica pela UF da empresa
    df["uf"] = (
        df["uf"]
        .fillna("Não informado")
        .astype(str)
        .str.upper()
        .str.strip()
    )

    df["origem"] = "Fora do Ceará"

    df.loc[
        df["uf"] == "CE",
        "origem",
    ] = "Ceará"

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

    # Busca os itens junto com os dados das empresas
    df = get_itens_com_empresa()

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

    # Converte o valor vencedor para número
    df["valor_vencedor"] = pd.to_numeric(
        df["valor_vencedor"],
        errors="coerce",
    ).fillna(0)

    # Verifica se a coluna existe
    if "categoria_despesa" not in df.columns:
        raise HTTPException(
            status_code=500,
            detail="A coluna categoria_despesa não está disponível nos dados.",
        )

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
        )["valor_vencedor"]
        .sum()
        .rename(
            columns={
                "categoria_despesa": "categoria",
                "valor_vencedor": "valor",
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