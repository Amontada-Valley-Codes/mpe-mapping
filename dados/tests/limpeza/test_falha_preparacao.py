"""Regressões de falhas na preparação, sem acesso ao banco."""

import unittest
from unittest.mock import Mock

import test_fluxo

from app.limpeza.dependencias import executar_pipeline
from app.limpeza.persistencia import PersistenciaBanco


class TestesFalhaPreparacao(unittest.TestCase):
    def setUp(self):
        """Reutiliza os documentos fictícios do teste de fluxo."""
        exemplo = test_fluxo.TestesFluxo()
        exemplo.setUp()

        self.dados = exemplo.dados
        self.parametros = exemplo.parametros

        self.salvar = Mock()
        self.registrar = Mock()

        self.persistencia = PersistenciaBanco(
            {
                "codigo_municipio": "004",
                "ano": 2025,
                "mes": 1,
                "status": "concluido",
            },
            salvar_despesas=self.salvar,
            registrar_relatorio=self.registrar,
        )

    def conferir_bloqueio(self):
        """Confere que somente o relatório de falha é enviado."""
        resultado = executar_pipeline(
            self.dados,
            parametros=self.parametros,
            persistencia=self.persistencia,
        )

        self.salvar.assert_not_called()
        self.registrar.assert_called_once()

        relatorio = resultado["relatorio"]

        self.assertEqual(
            relatorio["status"],
            "falha_preparacao",
        )

        self.assertFalse(
            relatorio["aprovado_na_limpeza"]
        )

        self.assertFalse(
            relatorio["pronto_para_persistencia"]
        )

        self.assertFalse(
            relatorio["totais_oficiais"]
        )

        self.assertEqual(
            resultado["contagens_gravadas"],
            {},
        )

        self.assertIsNone(
            relatorio["totais"]
        )

        self.assertIsInstance(
            relatorio["totais_diagnosticos"],
            dict,
        )

        relatorio_enviado = (
            self.registrar.call_args.args[0]
        )

        # Os números fora do limite ficam apenas no JSON diagnóstico.
        for campo in (
            "valor_empenhado",
            "valor_pago_bruto",
            "valor_estornado",
            "valor_pago_liquido",
        ):
            self.assertIsNone(
                relatorio_enviado[campo]
            )

        return relatorio

    def test_pagamento_acima_do_limite_registra_falha(self):
        self.dados["pagamentos"][0][
            "valor_nota_pagamento"
        ] = "10000000000000.00"

        self.conferir_bloqueio()

    def test_soma_acima_do_limite_registra_falha(self):
        # Cada empenho cabe em Numeric(15,2), mas a soma não.
        self.dados["empenhos"][0][
            "valor_empenhado"
        ] = "9999999999999.99"

        outro_empenho = dict(
            self.dados["empenhos"][0],
            numero_empenho="124",
        )

        self.dados["empenhos"].append(
            outro_empenho
        )

        relatorio = self.conferir_bloqueio()

        self.assertEqual(
            relatorio["totais_diagnosticos"][
                "valor_empenhado"
            ],
            "19999999999999.98",
        )


if __name__ == "__main__":
    unittest.main()