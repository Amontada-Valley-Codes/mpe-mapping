"""CNPJs que já estão na tabela `empresas`, para a ingestão não consultá-los de novo."""

TAMANHO_CONSULTA = 5000


def empresa_bruta_do_registro(registro) -> dict:
    """Devolve o cadastro no formato que `limpar_empresa` transforma de volta nos
    valores já gravados, para que o reenvio ao banco não altere a linha."""
    porte = registro.porte_empresa
    mei = registro.opcao_mei
    if mei is None and registro.classificacao_mpe == "MPE" and porte not in ("ME", "EPP"):
        mei = True  # linha antiga: a classificação MPE só pode vir do MEI
    return {
        "cnpj": registro.cnpj,
        "razao_social": registro.razao_social,
        "nome_fantasia": registro.nome_fantasia,
        "situacao_cadastral": registro.situacao_cadastral,
        "municipio": registro.municipio,
        "uf": registro.uf,
        "natureza_juridica": registro.natureza_juridica,
        "cnae_principal": registro.cnae_principal,
        "porte_empresa": porte,
        "opcao_mei": mei,
        "opcao_simples": registro.opcao_simples,
        "data_inicio_atividade": registro.data_inicio_atividade,
        "status_consulta": "sucesso",
        "consultado_em": registro.consultado_em.isoformat() if registro.consultado_em else None,
    }


def buscar_empresas_no_banco(cnpjs) -> dict[str, dict]:
    """{cnpj: cadastro bruto} para os CNPJs com cadastro completo em `empresas`.

    Linhas de consulta sem sucesso (timeout, 429, não encontrado) não contam: são
    pendências e a ingestão deve tentar de novo. Linhas antigas, sem status_consulta,
    contam quando têm razão social.
    """
    from sqlalchemy import and_, or_, select

    from app.database.db import SessionLocal
    from app.models.model import Empresa

    cnpjs = list(dict.fromkeys(cnpjs))
    completa = or_(
        Empresa.status_consulta == "sucesso",
        and_(Empresa.status_consulta.is_(None), Empresa.razao_social.is_not(None)),
    )
    encontrados = {}
    db = SessionLocal()
    try:
        for inicio in range(0, len(cnpjs), TAMANHO_CONSULTA):
            lote = cnpjs[inicio:inicio + TAMANHO_CONSULTA]
            consulta = select(Empresa).where(Empresa.cnpj.in_(lote), completa)
            for registro in db.execute(consulta).scalars():
                encontrados[registro.cnpj] = empresa_bruta_do_registro(registro)
    finally:
        db.close()
    return encontrados
