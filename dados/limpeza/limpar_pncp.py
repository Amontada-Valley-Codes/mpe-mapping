from datetime import datetime
from decimal import Decimal, InvalidOperation
from typing import Annotated

from pydantic import BaseModel, ConfigDict, ValidationError, WrapValidator, TypeAdapter


def preservar_se_invalido(valor, handler):
    try:
        return handler(valor)
    except ValidationError:
        return valor


InteiroFlexivel = Annotated[int, WrapValidator(preservar_se_invalido)]
TextoFlexivel = Annotated[str, WrapValidator(preservar_se_invalido)]
DataFlexivel = Annotated[datetime, WrapValidator(preservar_se_invalido)]
ValorFlexivel = Annotated[Decimal, WrapValidator(preservar_se_invalido)]


class OrgaoEntidade(BaseModel):
    cnpj: TextoFlexivel | None = None
    razaoSocial: TextoFlexivel | None = None


class UnidadeOrgao(BaseModel):
    ufSigla: TextoFlexivel | None = None
    municipioNome: TextoFlexivel | None = None
    codigoIbge: TextoFlexivel | None = None


OrgaoFlexivel = Annotated[OrgaoEntidade, WrapValidator(preservar_se_invalido)]
UnidadeFlexivel = Annotated[UnidadeOrgao, WrapValidator(preservar_se_invalido)]


class LicitacaoPNCP(BaseModel):
    model_config = ConfigDict(extra="allow")

    numeroControlePNCP: TextoFlexivel | None = None
    anoCompra: InteiroFlexivel | None = None
    sequencialCompra: InteiroFlexivel | None = None

    orgaoEntidade: OrgaoFlexivel | None = None
    unidadeOrgao: UnidadeFlexivel | None = None

    objetoCompra: TextoFlexivel | None = None
    modalidadeId: InteiroFlexivel | None = None
    modalidadeNome: TextoFlexivel | None = None

    dataPublicacaoPncp: DataFlexivel | None = None
    dataAberturaProposta: DataFlexivel | None = None
    dataEncerramentoProposta: DataFlexivel | None = None

    valorTotalEstimado: ValorFlexivel | None = None
    valorTotalHomologado: ValorFlexivel | None = None


def validar_cnpj(cnpj: str) -> bool:
    cnpj = "".join(numero for numero in cnpj if numero.isdigit())
    if len(cnpj) != 14 or len(set(cnpj)) == 1:
        return False

    def calcular_digito(numeros, pesos):
        soma = sum(int(numero) * peso for numero, peso in zip(numeros, pesos))
        resto = soma % 11
        return 0 if resto < 2 else 11 - resto

    pesos_1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
    digito_1 = calcular_digito(cnpj[:12], pesos_1)
    pesos_2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
    digito_2 = calcular_digito(cnpj[:13], pesos_2)
    return digito_1 == int(cnpj[12]) and digito_2 == int(cnpj[13])


def validar_codigo_ibge(codigo: str) -> bool:
    return codigo.isdigit() and len(codigo) == 7


def verificar_alertas_cnpj(registro: dict) -> list[dict]:
    alertas = []
    orgao = registro.get("orgaoEntidade") or {}
    cnpj = orgao.get("cnpj") if isinstance(orgao, dict) else None

    if not isinstance(cnpj, str) or not validar_cnpj(cnpj):
        alertas.append({
            "numeroControlePNCP": registro.get("numeroControlePNCP"),
            "campo": "orgaoEntidade.cnpj",
            "valor": cnpj,
            "tipo": "cnpj_invalido",
            "mensagem": "CNPJ inválido ou ausente",
        })
    return alertas


def verificar_alertas_ibge(registro: dict) -> list[dict]:
    alertas = []
    unidade = registro.get("unidadeOrgao") or {}
    codigo = unidade.get("codigoIbge") if isinstance(unidade, dict) else None

    if codigo is not None and (
        not isinstance(codigo, str) or not validar_codigo_ibge(codigo)
    ):
        alertas.append({
            "numeroControlePNCP": registro.get("numeroControlePNCP"),
            "campo": "unidadeOrgao.codigoIbge",
            "valor": codigo,
            "tipo": "ibge_invalido",
            "mensagem": "Código IBGE inválido",
        })
    return alertas


def verificar_alertas_campos_ausentes(registro: dict) -> list[dict]:
    alertas = []
    campos = [
        "numeroControlePNCP",
        "anoCompra",
        "sequencialCompra",
        "orgaoEntidade",
        "objetoCompra",
        "modalidadeId",
        "modalidadeNome",
        "dataPublicacaoPncp",
        "valorTotalEstimado",
    ]

    for campo in campos:
        valor = registro.get(campo)
        if valor is None or (isinstance(valor, str) and not valor.strip()):
            alertas.append({
                "numeroControlePNCP": registro.get("numeroControlePNCP"),
                "campo": campo,
                "valor": valor,
                "tipo": "campo_ausente",
                "mensagem": f"Campo {campo} ausente ou vazio",
            })
    return alertas


def verificar_alertas_valores(registro: dict) -> list[dict]:
    alertas = []
    for campo in ("valorTotalEstimado", "valorTotalHomologado"):
        valor = registro.get(campo)
        if valor is None:
            continue
        try:
            numero = Decimal(str(valor))
        except (InvalidOperation, ValueError, TypeError):
            alertas.append({
                "numeroControlePNCP": registro.get("numeroControlePNCP"),
                "campo": campo,
                "valor": valor,
                "tipo": "valor_invalido",
                "mensagem": "Valor monetário não convertível",
            })
            continue
        if not numero.is_finite():
            alertas.append({
                "numeroControlePNCP": registro.get("numeroControlePNCP"),
                "campo": campo,
                "valor": valor,
                "tipo": "valor_invalido",
                "mensagem": "Valor monetário não finito",
            })
        elif numero < 0:
            alertas.append({
                "numeroControlePNCP": registro.get("numeroControlePNCP"),
                "campo": campo,
                "valor": str(valor),
                "tipo": "valor_negativo",
                "mensagem": "Valor monetário negativo encontrado",
            })
    return alertas


def verificar_alertas_datas(registro: dict) -> list[dict]:
    alertas = []
    campos = [
        "dataPublicacaoPncp",
        "dataAberturaProposta",
        "dataEncerramentoProposta",
    ]
    datas = {}

    for campo in campos:
        valor = registro.get(campo)
        if valor is None or valor == "":
            continue

        try:
            if isinstance(valor, datetime):
                data = valor
            else:
                data = datetime.fromisoformat(str(valor).replace("Z", "+00:00"))
            datas[campo] = data
        except (ValueError, TypeError):
            alertas.append({
                "numeroControlePNCP": registro.get("numeroControlePNCP"),
                "campo": campo,
                "valor": valor,
                "tipo": "data_invalida",
                "mensagem": "Data em formato inválido",
            })

    abertura = datas.get("dataAberturaProposta")
    encerramento = datas.get("dataEncerramentoProposta")

    if abertura is not None and encerramento is not None:
        try:
            inconsistente = encerramento < abertura
        except TypeError:
            inconsistente = False

        if inconsistente:
            alertas.append({
                "numeroControlePNCP": registro.get("numeroControlePNCP"),
                "campo": "dataEncerramentoProposta",
                "valor": registro.get("dataEncerramentoProposta"),
                "tipo": "data_inconsistente",
                "mensagem": "Encerramento anterior à abertura das propostas",
            })

    return alertas



def verificar_alertas_tipos(registro: dict) -> list[dict]:
    """Registra campos não convertíveis sem descartar a licitação."""
    alertas = []
    tipos = {
        "numeroControlePNCP": str,
        "anoCompra": int,
        "sequencialCompra": int,
        "objetoCompra": str,
        "modalidadeId": int,
        "modalidadeNome": str,
        "orgaoEntidade": OrgaoEntidade,
        "unidadeOrgao": UnidadeOrgao,
    }
    for campo, tipo_esperado in tipos.items():
        valor = registro.get(campo)
        if valor is None:
            continue
        try:
            TypeAdapter(tipo_esperado).validate_python(valor)
        except ValidationError:
            alertas.append({
                "numeroControlePNCP": registro.get("numeroControlePNCP"),
                "campo": campo,
                "valor": valor,
                "tipo": "tipo_invalido",
                "mensagem": f"Campo {campo} com tipo ou formato incompatível",
            })
    return alertas

def limpar_licitacoes(registros: list[dict]) -> dict:
    validos = []
    erros = []
    duplicados = []
    identificadores = set()

    for indice, registro in enumerate(registros):
        try:
            licitacao = LicitacaoPNCP.model_validate(registro)
            numero = licitacao.numeroControlePNCP
            # Identificadores não textuais também devem ser preservados.
            chave = numero if isinstance(numero, str) else None

            if chave and chave in identificadores:
                duplicados.append({
                    "indice": indice,
                    "numeroControlePNCP": numero,
                    "registro_original": registro,
                })
                continue

            if chave:
                identificadores.add(chave)

            erros.extend(verificar_alertas_tipos(registro))
            erros.extend(verificar_alertas_cnpj(registro))
            erros.extend(verificar_alertas_ibge(registro))
            erros.extend(verificar_alertas_valores(registro))
            erros.extend(verificar_alertas_campos_ausentes(registro))
            erros.extend(verificar_alertas_datas(registro))
            validos.append(licitacao.model_dump(mode="json", warnings=False))

        except ValidationError as erro:
            erros.append({
                "indice": indice,
                "numeroControlePNCP": registro.get("numeroControlePNCP"),
                "registro_original": registro,
                "erros": erro.errors(include_url=False, include_context=False),
            })

    return {"validos": validos, "erros": erros, "duplicados": duplicados}

