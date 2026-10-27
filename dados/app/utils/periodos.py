from calendar import monthrange
from datetime import date
from typing import Iterator


def gerar_periodos_mensais(inicio: date, fim: date) -> Iterator[tuple[int, int, date, date, bool]]:
    if inicio > fim:
        raise ValueError("A data inicial não pode ser maior que a final.")

    ano, mes = inicio.year, inicio.month
    while (ano, mes) <= (fim.year, fim.month):
        primeiro_dia = date(ano, mes, 1)
        ultimo_dia = date(ano, mes, monthrange(ano, mes)[1])
        inicio_periodo = max(primeiro_dia, inicio)
        fim_periodo = min(ultimo_dia, fim)
        mes_completo = inicio_periodo == primeiro_dia and fim_periodo == ultimo_dia

        yield ano, mes, inicio_periodo, fim_periodo, mes_completo

        if mes == 12:
            ano, mes = ano + 1, 1
        else:
            mes += 1
