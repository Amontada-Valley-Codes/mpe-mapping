"""Validação da referência documental dos registros do lote."""

import copy
import unittest

from tests.limpeza import test_fluxo
from app.limpeza.dependencias import executar_pipeline


class TestesMesDocumental(unittest.TestCase):
    def setUp(self):
        exemplo = test_fluxo.TestesFluxo()
        exemplo.setUp()

        self.dados = copy.deepcopy(exemplo.dados)
        self.parametros = copy.deepcopy(exemplo.parametros)

    def executar(self):
        return executar_pipeline(
            self.dados,
            parametros=self.parametros,
            simular=True,
        )

    def test_pagamento_de_outro_mes_bloqueia(self):
        self.dados["pagamentos"][0][
            "data_referencia_doc"
        ] = "202502"

        resultado = self.executar()
        relatorio = resultado["relatorio"]

        self.assertFalse(relatorio["aprovado_na_limpeza"])
        self.assertFalse(relatorio["pronto_para_persistencia"])
        self.assertEqual(resultado["contagens_gravadas"], {})

        self.assertTrue(
            any(
                evento["colecao"] == "pagamentos"
                and evento["motivo"] == "referencia_fora_do_lote"
                and evento["bloqueante"]
                for evento in relatorio["eventos"]
            )
        )

    def test_estorno_de_outro_mes_no_lote_bloqueia(self):
        self.dados["estornos"][0][
            "data_referencia_doc"
        ] = "202502"

        relatorio = self.executar()["relatorio"]

        self.assertFalse(relatorio["aprovado_na_limpeza"])

        self.assertTrue(
            any(
                evento["colecao"] == "estornos"
                and evento["motivo"] == "referencia_fora_do_lote"
                and evento["bloqueante"]
                for evento in relatorio["eventos"]
            )
        )

    def test_empenho_anterior_ao_mes_do_lote_e_permitido(self):
        # A ingestão traz empenhos anteriores para resolver
        # os vínculos dos pagamentos do mês consultado.
        self.parametros["data_inicio"] = "20250201"
        self.parametros["data_fim"] = "20250228"

        for pagamento in self.dados["pagamentos"]:
            pagamento["data_referencia_doc"] = "202502"

        self.dados["estornos"][0][
            "data_referencia_doc"
        ] = "202502"

        # O empenho continua na referência janeiro.
        self.assertEqual(
            self.dados["empenhos"][0]["data_referencia_doc"],
            "202501",
        )

        relatorio = self.executar()["relatorio"]

        self.assertTrue(
            relatorio["aprovado_na_limpeza"],
            relatorio["eventos"],
        )


if __name__ == "__main__":
    unittest.main()