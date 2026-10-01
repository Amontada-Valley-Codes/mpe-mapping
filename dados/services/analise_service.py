from fastapi import HTTPException

from analise.analise import (
    preparar_dados,
    aplicar_filtros,
    analisar_me_epp,
)

from database.get_db import (
    get_itens_licitacao,
    get_dotacoes,
    get_empresas,
)


def obter_analise(
    municipio_codigo: str,
    ano: int,
):
    """
    Obtém a análise financeira de MPE, ME, EPP
    e demais empresas para um município e ano.

    O filtro oficial utilizado é:
        municipio_codigo + ano

    A lógica dos cálculos permanece no módulo
    analise.analise.
    """

    # ========================================================
    # 1. BUSCA OS DADOS DO BANCO
    # ========================================================

    try:
        itens = get_itens_licitacao()
        dotacoes = get_dotacoes()
        empresas = get_empresas()

    except Exception:
        raise HTTPException(
            status_code=500,
            detail="Erro ao consultar o banco de dados.",
        )

    # ========================================================
    # 2. PREPARA E CRUZA OS DADOS
    # ========================================================

    try:
        dados, dotacoes_preparadas = preparar_dados(
            itens,
            dotacoes,
            empresas,
        )

    except Exception as erro:
        raise HTTPException(
            status_code=500,
            detail=f"Erro ao preparar os dados: {erro}",
        )

    # ========================================================
    # 3. VERIFICA SE O MUNICÍPIO EXISTE
    # ========================================================

    municipios = (
        dados["codigo_municipio"]
        .astype(str)
        .str.strip()
    )

    if str(municipio_codigo) not in municipios.values:

        raise HTTPException(
            status_code=404,
            detail="Município não encontrado.",
        )

    # ========================================================
    # 4. FILTRA MUNICÍPIO + ANO
    # ========================================================

    data_inicio = f"{ano}-01-01"
    data_fim = f"{ano}-12-31"

    dados_filtrados = aplicar_filtros(
        dados,
        municipio=municipio_codigo,
        data_inicio=data_inicio,
        data_fim=data_fim,
    )

    # ========================================================
    # 5. VERIFICA SE EXISTEM DADOS PARA O RECORTE
    # ========================================================

    if dados_filtrados.empty:

        raise HTTPException(
            status_code=404,
            detail=(
                "Não existem dados para o município "
                "e ano informados."
            ),
        )

    # ========================================================
    # 6. CALCULA MPE, ME, EPP E OUTROS
    # ========================================================
    #
    # A regra de cálculo permanece na função
    # analisar_me_epp().
    #
    # Não fazemos os cálculos novamente aqui.
    # ========================================================

    resultado = analisar_me_epp(
        dados,
        municipio_codigo=municipio_codigo,
        ano_inicio=ano,
    )

    # ========================================================
    # 7. MONTA A RESPOSTA DA API
    # ========================================================

    return {
        "municipio_codigo": str(municipio_codigo),
        "ano": int(ano),

        "valor_total": resultado["valor_total"],
        "valor_mpe": resultado["valor_mpe"],
        "valor_me": resultado["valor_me"],
        "valor_epp": resultado["valor_epp"],
        "valor_outros": resultado["valor_outros"],

        "percentual_valor_mpe":
            resultado["percentual_valor_mpe"],

        "percentual_valor_me":
            resultado["percentual_valor_me"],

        "percentual_valor_epp":
            resultado["percentual_valor_epp"],

        "percentual_valor_demais":
            resultado["percentual_valor_demais"],
    }