import os
import threading
import time
from collections import OrderedDict
from typing import Callable, Hashable, TypeVar

T = TypeVar("T")

# Validade padrão das tabelas em memória. 0 desliga o cache.
TTL_PADRAO_SEGUNDOS = 15 * 60


def ler_inteiro_env(nome: str, padrao: int, minimo: int = 0) -> int:
    valor = os.getenv(nome, "").strip()
    try:
        numero = int(valor)
    except ValueError:
        return padrao
    return numero if numero >= minimo else padrao


class CacheTTL:
    """
    Cache em memória com validade e tamanho máximo.

    Pedidos simultâneos da mesma chave esperam um único cálculo em vez de
    repetir a consulta ao banco (o dashboard dispara vários gráficos juntos).
    O valor guardado é compartilhado: quem usa não deve alterá-lo no lugar.
    """

    def __init__(self, ttl_segundos: int, maximo_entradas: int):
        self._ttl = ttl_segundos
        self._maximo = max(1, maximo_entradas)
        self._entradas: OrderedDict[Hashable, tuple[float, object]] = OrderedDict()
        self._trava = threading.Lock()
        self._travas_por_chave: dict[Hashable, threading.Lock] = {}

    def _valido(self, chave: Hashable):
        entrada = self._entradas.get(chave)
        if entrada and entrada[0] > time.monotonic():
            self._entradas.move_to_end(chave)
            return entrada
        self._entradas.pop(chave, None)
        return None

    def obter(self, chave: Hashable, calcular: Callable[[], T]) -> T:
        if self._ttl <= 0:
            return calcular()

        with self._trava:
            entrada = self._valido(chave)
            if entrada:
                return entrada[1]  # type: ignore[return-value]
            trava_chave = self._travas_por_chave.setdefault(chave, threading.Lock())

        with trava_chave:
            # Outro pedido pode ter terminado o cálculo enquanto esperávamos.
            with self._trava:
                entrada = self._valido(chave)
                if entrada:
                    return entrada[1]  # type: ignore[return-value]

            try:
                valor = calcular()
            finally:
                with self._trava:
                    self._travas_por_chave.pop(chave, None)

            with self._trava:
                self._entradas[chave] = (time.monotonic() + self._ttl, valor)
                self._entradas.move_to_end(chave)
                while len(self._entradas) > self._maximo:
                    self._entradas.popitem(last=False)

            return valor

    def limpar(self) -> int:
        with self._trava:
            quantidade = len(self._entradas)
            self._entradas.clear()
            return quantidade


# Cache da API (análises, gráficos e KPIs). Fica aqui, e não na rota, para a ingestão
# poder limpá-lo depois de uma carga sem importar a camada de rotas.
cache_api = CacheTTL(
    ler_inteiro_env("DADOS_CACHE_TTL_SEGUNDOS", TTL_PADRAO_SEGUNDOS),
    ler_inteiro_env("DADOS_CACHE_MAX_PREPARADOS", 64, minimo=1),
)


def limpar_cache_api() -> int:
    return cache_api.limpar()
