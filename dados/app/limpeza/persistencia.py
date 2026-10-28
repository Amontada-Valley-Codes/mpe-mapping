"""Integra a limpeza à persistência de despesas já existente."""

from .normalizacao import codigo, moeda
from .preparar_banco import preparar_dados_para_banco
from .validar_final import preparar_relatorio_para_banco


CAMPOS_MONETARIOS_RELATORIO = (
    "valor_empenhado",
    "valor_pago_bruto",
    "valor_estornado",
    "valor_pago_liquido",
)


class PersistenciaBanco:
    """Conecta o pipeline ao loader do banco.

    Criar ou importar esta classe não abre conexão.

    O serviço deve iniciar o controle do mês antes de solicitar
    a gravação. O loader existente é responsável pela transação.

    As funções podem ser fornecidas nos testes para evitar
    acesso ao banco.
    """

    def __init__(
        self,
        controle,
        *,
        salvar_despesas=None,
        registrar_relatorio=None,
    ):
        """Guarda o contexto documental do mês que será processado."""
        if not isinstance(controle, dict):
            raise ValueError(
                "controle deve ser um dicionário"
            )

        exigidos = {
            "codigo_municipio",
            "ano",
            "mes",
            "status",
        }

        faltando = exigidos - set(controle)

        if faltando:
            raise ValueError(
                f"Campos do controle ausentes: {sorted(faltando)}"
            )

        ano = controle["ano"]
        mes = controle["mes"]

        if (
            isinstance(ano, bool)
            or not isinstance(ano, int)
            or not 2000 <= ano <= 9999
        ):
            raise ValueError(
                "O ano do controle deve ser um inteiro válido"
            )

        if (
            isinstance(mes, bool)
            or not isinstance(mes, int)
            or not 1 <= mes <= 12
        ):
            raise ValueError(
                "O mês do controle deve estar entre 1 e 12"
            )

        if controle["status"] not in {
            "concluido",
            "parcial",
            "sem_dados",
        }:
            raise ValueError(
                "Status de finalização do controle inválido"
            )

        self.controle = {
            "codigo_municipio": codigo(
                controle["codigo_municipio"],
                largura=3,
            ),
            "ano": ano,
            "mes": mes,
            "status": controle["status"],
        }

        self._salvar_despesas = salvar_despesas
        self._registrar_relatorio = registrar_relatorio

    def preparar(self, dados):
        """Organiza os dados limpos nas colunas reais das tabelas."""
        return preparar_dados_para_banco(dados)

    def _conferir_contexto(self, relatorio):
        """Evita gravar um relatório no município ou mês errado."""
        parametros = relatorio.get("parametros", {})

        municipio = codigo(
            parametros.get("codigo_municipio"),
            largura=3,
        )

        referencia = (
            f"{self.controle['ano']:04d}"
            f"{self.controle['mes']:02d}"
        )

        if municipio != self.controle["codigo_municipio"]:
            raise ValueError(
                "Município do relatório diferente do controle"
            )

        if parametros.get("referencia_documental") != referencia:
            raise ValueError(
                "Referência documental do relatório "
                "diferente do mês do controle"
            )

    def _preparar_relatorio(self, relatorio):
        """Prepara o resumo e converte dinheiro para Decimal."""
        self._conferir_contexto(relatorio)

        preparado = preparar_relatorio_para_banco(
            relatorio
        )

        for campo in CAMPOS_MONETARIOS_RELATORIO:
            valor = preparado.get(campo)

            if valor is not None:
                preparado[campo] = moeda(valor)

        return preparado

    def salvar_lote(self, dados, relatorio):
        """Entrega dados e relatório aprovado à transação do loader."""
        if (
            not relatorio.get("aprovado_na_limpeza")
            or not relatorio.get("pronto_para_persistencia")
        ):
            raise ValueError(
                "Lote não aprovado para persistência"
            )

        preparado = self._preparar_relatorio(
            relatorio
        )

        salvar = self._salvar_despesas

        if salvar is None:
            from app.database.loader import (
                salvar_despesas_no_banco,
            )

            salvar = salvar_despesas_no_banco

        return salvar(
            dados,
            controle=dict(self.controle),
            relatorio=preparado,
            atualizar_views=False,
        )

    def salvar_relatorio_falha(self, relatorio):
        """Grava somente o relatório de um lote reprovado."""
        if (
            relatorio.get("aprovado_na_limpeza")
            or relatorio.get("pronto_para_persistencia")
        ):
            raise ValueError(
                "Relatório aprovado não pode ser registrado como falha"
            )

        preparado = self._preparar_relatorio(
            relatorio
        )

        registrar = self._registrar_relatorio

        if registrar is None:
            from app.database.loader import (
                registrar_relatorio_limpeza,
            )

            registrar = registrar_relatorio_limpeza

        return registrar(
            preparado,
            codigo_municipio=self.controle["codigo_municipio"],
            ano=self.controle["ano"],
            mes=self.controle["mes"],
            aprovado=False,
        )