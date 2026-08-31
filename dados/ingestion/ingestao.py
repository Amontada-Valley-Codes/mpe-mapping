from ingestion.tce import (
    buscar_itens_tce,
    buscar_dotacoes_tce,
)

from ingestion.opencnpj import buscar_empresa_opencnpj


def buscar_dados(
    codigo_municipio,
    data_inicio,
    data_fim,
):
    # ========================================================
    # 1. ITENS / VENCEDORES
    # ========================================================

    itens = buscar_itens_tce(
        codigo_municipio=codigo_municipio,
        data_inicio=data_inicio,
        data_fim=data_fim,
    )

    # ========================================================
    # 2. DOTAÇÕES / NATUREZA DA DESPESA
    # ========================================================

    dotacoes = buscar_dotacoes_tce(
        codigo_municipio=codigo_municipio,
        data_inicio=data_inicio,
        data_fim=data_fim,
    )

    # ========================================================
    # 3. EMPRESAS
    # ========================================================

    empresas = []

    # Evita consultar o mesmo CNPJ várias vezes
    cnpjs_consultados = set()

    for item in itens:

        cnpj = item.get(
            "numero_documento_negociante"
        )

        tipo_negociante = item.get(
            "codigo_tipo_negociante"
        )

        # Só consulta Pessoa Jurídica
        if tipo_negociante != "1":
            continue

        if not cnpj:
            continue

        if cnpj in cnpjs_consultados:
            continue

        cnpjs_consultados.add(cnpj)

        print(
            f"Consultando empresa: {cnpj}"
        )

        empresa = buscar_empresa_opencnpj(
            cnpj
        )

        if empresa is not None:
            empresas.append(empresa)

    # ========================================================
    # RETORNO DA INGESTÃO
    # ========================================================

    return {
        "itens": itens,
        "dotacoes": dotacoes,
        "empresas": empresas,
    }