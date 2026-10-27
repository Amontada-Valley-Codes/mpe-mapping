"""Diagnósticos estruturados e deduplicação de registros."""

from dataclasses import dataclass, field


class ConflitoDuplicidade(ValueError):
    """Interrompe o lote quando a mesma identidade tem conteúdos diferentes."""


@dataclass
class Diagnostico:
    """Acumula os eventos encontrados durante a limpeza."""

    eventos: list = field(default_factory=list)

    def adicionar(
        self,
        colecao,
        indice,
        motivo,
        *,
        bloqueante=False,
        campo=None,
        **detalhes,
    ):
        """Registra a origem, a causa e a gravidade de um problema.

        O índice localiza o problema na entrada.
        Ele não é utilizado para relacionar registros.
        """
        self.eventos.append(
            {
                "colecao": colecao,
                "indice": indice,
                "motivo": motivo,
                "bloqueante": bloqueante,
                "campo": campo,
                **detalhes,
            }
        )

    def unicos(self, registros, identidade, colecao):
        """Conta registros iguais uma vez e interrompe conflitos."""
        vistos = {}

        for registro in registros:
            chave = identidade(registro)

            if chave in vistos:
                if vistos[chave] != registro:
                    self.adicionar(
                        colecao,
                        None,
                        "duplicidade_conflitante",
                        bloqueante=True,
                        identidade=(
                            list(chave)
                            if isinstance(chave, tuple)
                            else chave
                        ),
                    )

                    raise ConflitoDuplicidade(
                        f"{colecao}: duplicidade conflitante "
                        f"em {chave!r}"
                    )

                self.adicionar(
                    colecao,
                    None,
                    "duplicata_identica",
                )

            else:
                vistos[chave] = registro

        return list(vistos.values())