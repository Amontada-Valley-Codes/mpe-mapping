"""CNPJs que já estão na tabela `empresas`, para a ingestão não consultá-los de novo."""

_PORTE_BRUTO = {
    "ME": "Microempresa (ME)",
    "EPP": "Empresa de Pequeno Porte (EPP)",
    "DEMAIS": "Demais",
}
TAMANHO_CONSULTA = 5000


def empresa_bruta_do_registro(registro) -> dict:
    """Devolve o cadastro no formato do OpenCNPJ que `limpar_empresa` transforma
    exatamente nos valores já gravados (porte e MEI são recuperados da classificação),
    para que o reenvio ao banco não altere a linha."""
    porte = registro.porte_empresa
    mei = "S" if registro.classificacao_mpe == "MPE" and porte not in ("ME", "EPP") else "N"
    return {
        "cnpj": registro.cnpj,
        "razao_social": registro.razao_social,
        "nome_fantasia": registro.nome_fantasia,
        "situacao_cadastral": registro.situacao_cadastral,
        "municipio": registro.municipio,
        "uf": registro.uf,
        "natureza_juridica": registro.natureza_juridica,
        "cnae_principal": registro.cnae_principal,
        "porte_empresa": _PORTE_BRUTO.get(porte, porte),
        "opcao_mei": mei,
    }


def buscar_empresas_no_banco(cnpjs) -> dict[str, dict]:
    """{cnpj: cadastro bruto} para os CNPJs que já existem em `empresas`."""
    from sqlalchemy import select

    from app.database.db import SessionLocal
    from app.models.model import Empresa

    cnpjs = list(dict.fromkeys(cnpjs))
    encontrados = {}
    db = SessionLocal()
    try:
        for inicio in range(0, len(cnpjs), TAMANHO_CONSULTA):
            lote = cnpjs[inicio:inicio + TAMANHO_CONSULTA]
            for registro in db.execute(select(Empresa).where(Empresa.cnpj.in_(lote))).scalars():
                encontrados[registro.cnpj] = empresa_bruta_do_registro(registro)
    finally:
        db.close()
    return encontrados
