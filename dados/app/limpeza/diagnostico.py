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

    def unicos(
        self,
        registros,
        identidade,
        colecao,
        *,
        comparar_sem_referencia=False,
    ):
        """Conta documentos equivalentes uma vez e interrompe conflitos.

        Por padrão, compara todo o conteúdo normalizado.

        Quando comparar_sem_referencia=True, desconsidera somente
        data_referencia_doc na comparação. Para documentos iguais
        nos demais campos, mantém a maior referência AAAAMM.

        Essa opção não resolve diferenças de valor, credor, natureza,
        datas financeiras ou estado de estorno.
        """
        vistos = {}

        for registro in registros:
            chave = identidade(registro)

            if chave not in vistos:
                vistos[chave] = registro
                continue

            anterior = vistos[chave]

            if comparar_sem_referencia:
                referencia_anterior = anterior.get(
                    "data_referencia_doc"
                )

                referencia_atual = registro.get(
                    "data_referencia_doc"
                )

                if (
                    not isinstance(referencia_anterior, str)
                    or not isinstance(referencia_atual, str)
                ):
                    raise ValueError(
                        "Normalize as referências documentais "
                        "antes de comparar duplicatas"
                    )

                conteudo_anterior = {
                    campo: valor
                    for campo, valor in anterior.items()
                    if campo != "data_referencia_doc"
                }

                conteudo_atual = {
                    campo: valor
                    for campo, valor in registro.items()
                    if campo != "data_referencia_doc"
                }

            else:
                conteudo_anterior = anterior
                conteudo_atual = registro

            if conteudo_anterior != conteudo_atual:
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

            if comparar_sem_referencia:
                if referencia_atual > referencia_anterior:
                    vistos[chave] = registro

        return list(vistos.values())