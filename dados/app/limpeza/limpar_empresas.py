"""
Limpeza dos dados de EMPRESAS vindos da ingestão (OpenCNPJ)
+ classificação MPE (Microempresa / Empresa de Pequeno Porte).

Etapas aplicadas:
    1. Padronizar CNPJ
    2. Tratar razão social e nome fantasia
    3. Padronizar situação cadastral
    4. Tratar município/UF
    5. Padronizar porte empresarial
    6. Classificar MPE / NÃO MPE / NÃO INFORMADO
"""

import re


def padronizar_cnpj(cnpj):
    """Mantém só os dígitos do CNPJ e garante que tenha 14 caracteres."""
    if not cnpj:
        return None

    cnpj = re.sub(r"\D", "", str(cnpj))

    if len(cnpj) != 14:
        return None

    return cnpj


def tratar_texto(texto):
    """
    Remove espaços extras nas pontas e no meio do texto.
    Usado pra razão social, nome fantasia, município.
    """
    if not texto:
        return None

    texto = texto.strip()
    texto = re.sub(r"\s+", " ", texto)

    return texto if texto else None


def padronizar_situacao_cadastral(situacao):
    """Padroniza a situação cadastral em maiúsculas, sem espaços extras."""
    situacao = tratar_texto(situacao)
    return situacao.upper() if situacao else None


def padronizar_uf(uf):
    """Garante que a UF tenha exatamente 2 letras maiúsculas."""
    if not uf:
        return None

    uf = str(uf).strip().upper()

    return uf if len(uf) == 2 else None


def padronizar_porte(porte_empresa):
    """
    Padroniza o texto do porte empresarial que vem do OpenCNPJ,
    ex: 'Empresa de Pequeno Porte (EPP)' -> 'EPP'.
    """
    if not porte_empresa:
        return None

    porte_empresa = porte_empresa.upper()

    if "MICROEMPRESA" in porte_empresa or "(ME)" in porte_empresa:
        return "ME"
    if "PEQUENO PORTE" in porte_empresa or "(EPP)" in porte_empresa:
        return "EPP"
    if "DEMAIS" in porte_empresa or "GRANDE" in porte_empresa:
        return "DEMAIS"

    return "NÃO INFORMADO"


def classificar_mpe(porte_padronizado, opcao_mei):
    """
    Classifica a empresa como MPE / OUTROS / NÃO INFORMADO.

    Regra:
        - ME ou EPP -> MPE
        - opcao_mei == 'S' -> MPE (MEI é um tipo de microempreendedor)
        - DEMAIS -> OUTROS (empresas que não são MPE)
        - qualquer outro caso -> NÃO INFORMADO
    """
    if opcao_mei == "S":
        return "MPE"

    if porte_padronizado in ("ME", "EPP"):
        return "MPE"

    if porte_padronizado == "DEMAIS":
        return "OUTROS"

    return "NÃO INFORMADO"


def limpar_empresa(empresa):
    """
    Aplica toda a limpeza em uma única empresa (dict vindo do OpenCNPJ).
    Retorna a empresa limpa, ou None se for inválida e deve ser descartada.
    """
    cnpj = padronizar_cnpj(empresa.get("cnpj"))
    razao_social = tratar_texto(empresa.get("razao_social"))
    nome_fantasia = tratar_texto(empresa.get("nome_fantasia"))
    situacao_cadastral = padronizar_situacao_cadastral(empresa.get("situacao_cadastral"))
    municipio = tratar_texto(empresa.get("municipio"))
    uf = padronizar_uf(empresa.get("uf"))
    porte_padronizado = padronizar_porte(empresa.get("porte_empresa"))
    opcao_mei = empresa.get("opcao_mei")

    # campos obrigatórios: sem CNPJ ou razão social a empresa não tem valor analítico
    if cnpj is None or razao_social is None:
        return None

    return {
        "cnpj": cnpj,
        "razao_social": razao_social,
        "nome_fantasia": nome_fantasia,
        "situacao_cadastral": situacao_cadastral,
        "municipio": municipio,
        "uf": uf,
        "natureza_juridica": empresa.get("natureza_juridica"),
        "cnae_principal": empresa.get("cnae_principal"),
        "porte_empresa": porte_padronizado,
        "classificacao_mpe": classificar_mpe(porte_padronizado, opcao_mei),
    }


def limpar_empresas(empresas):
    """
    Limpa uma lista de empresas vindas da ingestão.
    Remove inválidas e duplicadas (mesmo CNPJ).
    """
    empresas_limpas = []
    cnpjs_vistos = set()

    for empresa in empresas:
        empresa_limpa = limpar_empresa(empresa)

        if empresa_limpa is None:
            continue

        if empresa_limpa["cnpj"] in cnpjs_vistos:
            continue

        cnpjs_vistos.add(empresa_limpa["cnpj"])
        empresas_limpas.append(empresa_limpa)

    return empresas_limpas


if __name__ == "__main__":
    # teste rápido e isolado, sem precisar rodar a ingestão inteira
    empresas_exemplo = [
        {
            "cnpj": "57685527000114",
            "razao_social": "DIVINA  PROVIDENCIA   PROMOCOES DE EVENTOS LTDA",
            "nome_fantasia": "",
            "situacao_cadastral": "Ativa",
            "municipio": "ITABAIANINHA",
            "uf": "SE",
            "natureza_juridica": "Sociedade Empresária Limitada",
            "cnae_principal": "9001902",
            "porte_empresa": "Empresa de Pequeno Porte (EPP)",
            "opcao_mei": "N",
        },
        # duplicada proposital, deve ser removida
        {
            "cnpj": "57.685.527/0001-14",  # mesmo CNPJ, com pontuação
            "razao_social": "DIVINA PROVIDENCIA PROMOCOES DE EVENTOS LTDA",
            "nome_fantasia": "",
            "situacao_cadastral": "Ativa",
            "municipio": "ITABAIANINHA",
            "uf": "SE",
            "natureza_juridica": "Sociedade Empresária Limitada",
            "cnae_principal": "9001902",
            "porte_empresa": "Empresa de Pequeno Porte (EPP)",
            "opcao_mei": "N",
        },
        {
            "cnpj": "45183459000106",
            "razao_social": "EMPRESA GRANDE EXEMPLO SA",
            "nome_fantasia": "GRANDE EXEMPLO",
            "situacao_cadastral": "Ativa",
            "municipio": "FORTALEZA",
            "uf": "CE",
            "natureza_juridica": "Sociedade Anônima",
            "cnae_principal": "1234567",
            "porte_empresa": "Demais",
            "opcao_mei": "N",
        },
        # inválida: sem CNPJ
        {
            "cnpj": None,
            "razao_social": "EMPRESA SEM CNPJ",
            "porte_empresa": "Microempresa (ME)",
            "opcao_mei": "N",
        },
    ]

    resultado = limpar_empresas(empresas_exemplo)

    print(f"Empresas recebidas: {len(empresas_exemplo)}")
    print(f"Empresas limpas: {len(resultado)}")
    print()
    for empresa in resultado:
        print(empresa)