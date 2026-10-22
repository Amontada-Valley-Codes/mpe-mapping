from app.ingestion.tce import buscar_itens_tce, buscar_dotacoes_tce
from app.ingestion.opencnpj import buscar_empresa_opencnpj, normalizar_cnpj


def buscar_dados(codigo_municipio, data_inicio, data_fim):
    """Coleta vencedoras/fornecedoras identificadas nos itens, não participantes.
    """
    parametros = dict(codigo_municipio=codigo_municipio,
                      data_inicio=data_inicio, data_fim=data_fim)
    itens = buscar_itens_tce(**parametros)
    dotacoes = buscar_dotacoes_tce(**parametros)

    empresas_por_documento = {}
    pendencias = []
    itens_pessoa_fisica = 0
    for indice, item in enumerate(itens):
        tipo = str(item.get("codigo_tipo_negociante", "")).strip()
        if tipo == "2":
            itens_pessoa_fisica += 1
            continue
        if tipo != "1":
            pendencias.append({"indice_item": indice, "motivo": "tipo_documento_ausente_ou_desconhecido"})
            continue
        documento = item.get("numero_documento_negociante")
        cnpj = normalizar_cnpj(documento)
        if not cnpj:
            pendencias.append({"indice_item": indice, "motivo": "cnpj_ausente"})
            continue
        if cnpj not in empresas_por_documento:
            print(f"Consultando vencedora/fornecedora: {cnpj}")
            consulta = buscar_empresa_opencnpj(cnpj, detalhar=True)
            # Preserva os campos cadastrais originais quando disponíveis.
            empresa = dict(consulta["dados"] or {})
            empresa.update(cnpj=cnpj, status_consulta=consulta["status"],
                           erro_consulta=consulta["erro"], indices_itens=[])
            empresa.setdefault("porte_empresa", None)
            empresas_por_documento[cnpj] = empresa
        empresas_por_documento[cnpj]["indices_itens"].append(indice)

    empresas = list(empresas_por_documento.values())
    resumo = {
        "total_itens": len(itens), "total_dotacoes": len(dotacoes),
        "documentos_pj_unicos": len(empresas),
        "cadastros_obtidos": sum(e["status_consulta"] == "sucesso" for e in empresas),
        "consultas_pendentes": sum(e["status_consulta"] != "sucesso" for e in empresas),
        "empresas_sem_porte": sum(not e.get("porte_empresa") for e in empresas),
        "itens_pessoa_fisica": itens_pessoa_fisica,
        "itens_com_pendencias": len(pendencias),
    }
    print(f"Resumo da ingestão: {resumo}")
    return {"itens": itens, "dotacoes": dotacoes, "empresas": empresas,
            "pendencias": pendencias, "resumo": resumo}