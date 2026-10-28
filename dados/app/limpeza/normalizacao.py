"""Conversões explícitas sem arredondamento financeiro ou perda de zeros."""

import re
from datetime import date, datetime
from decimal import Decimal, InvalidOperation, localcontext


def texto(valor):
    """Remove espaços excedentes; mantém ausência como None."""
    if valor is None:
        return None

    if not isinstance(valor, (str, int)) or isinstance(valor, bool):
        raise ValueError("Texto/código deve ser texto ou inteiro")

    return " ".join(str(valor).split()) or None


def codigo(valor, *, largura=None):
    """Valida código numérico preservando os zeros existentes."""
    valor = texto(valor)

    if not valor or not re.fullmatch(r"[0-9]+", valor):
        raise ValueError("Código ausente ou não numérico")

    if largura:
        if len(valor) > largura:
            raise ValueError(f"Código excede {largura} dígitos")

        valor = valor.zfill(largura)

    return valor


def exercicio(valor):
    """Aceita ano AAAA ou exercício SIM AAAA00."""
    valor = codigo(valor)

    if len(valor) == 6 and valor.endswith("00"):
        valor = valor[:4]

    if len(valor) != 4 or not 2000 <= int(valor) <= 9999:
        raise ValueError("Exercício deve ser AAAA ou AAAA00")

    return int(valor)


def data(valor):
    """Converte data ISO ou AAAAMMDD em date."""
    if isinstance(valor, datetime):
        return valor.date()

    if isinstance(valor, date):
        return valor

    if not isinstance(valor, str) or not valor.strip():
        raise ValueError("Data ausente ou inválida")

    valor = valor.strip()

    try:
        return datetime.fromisoformat(valor).date()
    except ValueError as erro:
        raise ValueError(f"Data inválida: {valor!r}") from erro


def moeda(valor):
    """Converte para Decimal finito, não negativo e sem fração de centavo."""
    if valor is None or isinstance(valor, bool):
        raise ValueError("Valor monetário ausente ou booleano")

    if not isinstance(valor, (str, int, float, Decimal)):
        raise ValueError("Tipo monetário inválido")

    try:
        numero = Decimal(str(valor))
    except (InvalidOperation, ValueError) as erro:
        raise ValueError("Valor monetário inválido") from erro

    if not numero.is_finite() or numero < 0:
        raise ValueError("Valor monetário negativo ou não finito")

    with localcontext() as contexto:
        contexto.prec = max(
            28,
            len(numero.as_tuple().digits)
            + abs(numero.adjusted())
            + 4,
        )

        if numero % Decimal("0.01") != 0:
            raise ValueError(
                "Valor monetário com fração de centavo"
            )

    return numero


def cnpj(valor):
    """Remove máscara e exige 14 dígitos, sem inventar zeros.

    Valida o formato; não verifica os dígitos verificadores.
    """
    if not isinstance(valor, str):
        raise ValueError(
            "CNPJ deve ser texto para preservar zeros iniciais"
        )

    valor = re.sub(r"[./\-\s]", "", valor)

    if not re.fullmatch(r"[0-9]{14}", valor):
        raise ValueError("CNPJ deve conter 14 dígitos")

    return valor


def booleano_cadastral(valor):
    """Reconhece representações explícitas; desconhecido permanece None."""
    if valor is None:
        return None

    if isinstance(valor, bool):
        return valor

    if isinstance(valor, (str, int)):
        valor = str(valor).strip().upper()

        if valor in ("S", "SIM", "TRUE", "1"):
            return True

        if valor in ("N", "NÃO", "NAO", "FALSE", "0"):
            return False

    return None


def referencia_documental(valor):
    """Valida a referência documental no formato AAAAMM.

    Não confunde referência documental com a data do
    pagamento ou com o exercício do orçamento.
    """
    referencia = codigo(valor)

    if len(referencia) != 6:
        raise ValueError(
            "Referência documental deve conter seis dígitos: AAAAMM"
        )

    ano = int(referencia[:4])
    mes = int(referencia[4:6])

    try:
        date(ano, mes, 1)
    except ValueError as erro:
        raise ValueError(
            f"Referência documental inválida: {referencia!r}"
        ) from erro

    return referencia

def codigo_administrativo(valor):
    """Valida código de órgão ou unidade, preservando letras e zeros."""
    valor = texto(valor)

    if not valor or not re.fullmatch(
        r"[A-Za-z0-9]{1,10}",
        valor,
    ):
        raise ValueError(
            "Código de órgão/unidade deve ter "
            "de 1 a 10 letras ou dígitos"
        )

    return valor