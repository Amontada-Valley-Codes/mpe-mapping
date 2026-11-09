"""
Limpeza dos cadastros de EMPRESAS (credores) vindos do OpenCNPJ
+ classificação MPE (RN-02).

Regras:
    - Consulta sem sucesso nunca é classificada por presunção: porte e
      classificação ficam "NÃO INFORMADO" e a empresa vira pendência cadastral.
    - Porte reconhecido por texto ("Microempresa (ME)", "ME") e por código
      ("01" ME, "03" EPP, "05" Demais). Nome empresarial com "ME" não define porte.
    - MPE = ME + EPP (+ MEI quando o cadastro indicar). Demais = OUTROS.
    - O porte é o cadastro ATUAL, não o da data do pagamento (RN-06).
    - codigo_ibge vem do nome do município (só CE, que é o que o municipios.json cobre).
    - CNPJ com dígito verificador inválido é descartado (mesmo algoritmo de limpar_itens.py).
"""
import re
import unicodedata
from datetime import date, datetime
from functools import lru_cache

from app.database.referencias import carregar_municipios
from app.limpeza.limpar_itens import validar_cnpj

COLUNAS = (
    "cnpj", "razao_social", "nome_fantasia", "situacao_cadastral", "municipio", "uf",
    "natureza_juridica", "cnae_principal", "porte_empresa", "classificacao_mpe",
    "codigo_ibge", "data_inicio_atividade", "opcao_simples", "opcao_mei",
    "status_consulta", "erro_consulta", "consultado_em",
)

NAO_INFORMADO = "NÃO INFORMADO"
PORTES_POR_CODIGO = {"01": "ME", "03": "EPP", "05": "DEMAIS"}


def padronizar_cnpj(cnpj):
    """Mantém só os dígitos do CNPJ e confere o dígito verificador oficial."""
    return validar_cnpj(cnpj)


def tratar_texto(texto):
    """
    Remove espaços extras nas pontas e no meio do texto.
    Usado pra razão social, nome fantasia, município.
    """
    if not texto:
        return None

    texto = str(texto).strip()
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
    Porte pelo texto ou pelo código do cadastro:
    'Empresa de Pequeno Porte (EPP)' / 'EPP' / '03' -> 'EPP'. Vazio ou
    desconhecido -> 'NÃO INFORMADO' (nunca se presume).
    """
    texto = tratar_texto(porte_empresa)
    if not texto:
        return NAO_INFORMADO

    texto = texto.upper()
    if texto.isdigit():
        return PORTES_POR_CODIGO.get(texto.zfill(2), NAO_INFORMADO)
    if texto == "ME" or "MICROEMPRESA" in texto or texto.endswith("(ME)"):
        return "ME"
    if texto == "EPP" or "PEQUENO PORTE" in texto or texto.endswith("(EPP)"):
        return "EPP"
    if "DEMAIS" in texto:
        return "DEMAIS"

    return NAO_INFORMADO


def padronizar_sim_nao(valor):
    """'S'/'N' do OpenCNPJ (ou bool) -> True/False; vazio ou outro valor -> None."""
    if isinstance(valor, bool):
        return valor
    texto = str(valor or "").strip().upper()
    if texto in ("S", "SIM"):
        return True
    if texto in ("N", "NAO", "NÃO"):
        return False
    return None


def classificar_mpe(porte_padronizado, mei):
    """
    MPE (ME, EPP ou MEI) / OUTROS (Demais) / NÃO INFORMADO.
    `mei` é o booleano de padronizar_sim_nao.
    """
    if mei is True or porte_padronizado in ("ME", "EPP"):
        return "MPE"

    if porte_padronizado == "DEMAIS":
        return "OUTROS"

    return NAO_INFORMADO


def _sem_acento(texto):
    return "".join(c for c in unicodedata.normalize("NFD", texto.upper()) if not unicodedata.combining(c)).strip()


@lru_cache(maxsize=1)
def _ibge_por_municipio_ce() -> dict[str, str]:
    return {
        _sem_acento(m["nome_municipio"]): m["codigo_ibge"]
        for m in carregar_municipios() if m["codigo_ibge"]
    }


def codigo_ibge_ce(municipio, uf):
    """Código IBGE do município cearense pelo nome (sem acento); outra UF ou desconhecido -> None."""
    if uf != "CE" or not municipio:
        return None
    return _ibge_por_municipio_ce().get(_sem_acento(municipio))


def _data(valor):
    try:
        return date.fromisoformat(str(valor)[:10]) if valor else None
    except ValueError:
        return None


def _data_hora(valor):
    try:
        return datetime.fromisoformat(str(valor)) if valor else None
    except ValueError:
        return None


def limpar_empresa(empresa):
    """
    Limpa uma empresa (dict da ingestão: cadastro do OpenCNPJ + status_consulta).
    Devolve o registro com as colunas da tabela `empresas`, ou None se não
    tiver CNPJ válido.
    """
    cnpj = padronizar_cnpj(empresa.get("cnpj"))
    if cnpj is None:
        return None

    status = tratar_texto(empresa.get("status_consulta")) or "sem_status"
    registro = {coluna: None for coluna in COLUNAS}
    registro.update(
        cnpj=cnpj,
        porte_empresa=NAO_INFORMADO,
        classificacao_mpe=NAO_INFORMADO,
        status_consulta=status,
        erro_consulta=tratar_texto(empresa.get("erro_consulta")),
        consultado_em=_data_hora(empresa.get("consultado_em")),
    )
    if status != "sucesso":
        return registro

    uf = padronizar_uf(empresa.get("uf"))
    municipio = tratar_texto(empresa.get("municipio"))
    mei = padronizar_sim_nao(empresa.get("opcao_mei"))
    porte = padronizar_porte(empresa.get("porte_empresa"))
    registro.update(
        razao_social=tratar_texto(empresa.get("razao_social")),
        nome_fantasia=tratar_texto(empresa.get("nome_fantasia")),
        situacao_cadastral=padronizar_situacao_cadastral(empresa.get("situacao_cadastral")),
        municipio=municipio,
        uf=uf,
        natureza_juridica=tratar_texto(empresa.get("natureza_juridica")),
        cnae_principal=tratar_texto(empresa.get("cnae_principal")),
        porte_empresa=porte,
        classificacao_mpe=classificar_mpe(porte, mei),
        codigo_ibge=codigo_ibge_ce(municipio, uf),
        data_inicio_atividade=_data(empresa.get("data_inicio_atividade")),
        opcao_simples=padronizar_sim_nao(empresa.get("opcao_simples")),
        opcao_mei=mei,
    )
    return registro


def limpar_empresas(empresas):
    """
    Limpa as empresas da ingestão. Remove só CNPJ inválido e repetido; as
    consultas sem sucesso permanecem. Retorna (empresas, pendencias), com
    pendencias no formato da tabela pendencias_cadastrais.
    """
    limpas = {}
    for empresa in empresas:
        limpa = limpar_empresa(empresa)
        if limpa is not None:
            limpas.setdefault(limpa["cnpj"], limpa)

    pendencias = [
        {
            "cnpj": e["cnpj"],
            "status_consulta": e["status_consulta"],
            "erro_consulta": e["erro_consulta"],
            "consultado_em": e["consultado_em"],
        }
        for e in limpas.values() if e["status_consulta"] != "sucesso"
    ]
    return list(limpas.values()), pendencias
