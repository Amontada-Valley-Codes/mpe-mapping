"""Testes do pipeline com estorno de outra referência."""

import copy
import unittest

from tests.limpeza import test_fluxo
from app.limpeza.dependencias import executar_pipeline


class TestesPipelineApoio(unittest.TestCase):
    def setUp(self):
        exemplo = test_fluxo.TestesFluxo()
        exemplo.setUp()

        self.dados = copy.deepcopy(exemplo.dados)
        self.parametros = copy.deepcopy(exemplo.parametros)

        # O lote contém pagamentos de janeiro.
        # O documento de cancelamento vem de outubro.
        self.apoio = self.dados.pop("estornos")
        self.dados["estornos"] = []

        self.apoio[0]["data_referencia_doc"] = "202510"
        self.apoio[0]["data_estorno_pagamento"] = "2025-10-01"

    def executar(self):
        return executar_pipeline(
            self.dados,
            parametros=self.parametros,
            estornos_apoio=self.apoio,
            simular=True,
        )

    def test_apoio_concilia_sem_entrar_no_lote(self):
        dados_originais = copy.deepcopy(self.dados)
        apoio_original = copy.deepcopy(self.apoio)

        resultado = self.executar()
        relatorio = resultado["relatorio"]

        self.assertTrue(relatorio["aprovado_na_limpeza"])

        self.assertEqual(
            relatorio["totais"],
            {
                "valor_empenhado": "100.00",
                "valor_pago_bruto": "100.00",
                "valor_estornado": "40.00",
                "valor_pago_liquido": "60.00",
            },
        )

        self.assertEqual(
            relatorio["contagens_entrada"]["estornos"],
            0,
        )
        self.assertEqual(
            relatorio["contagens_limpas"]["estornos"],
            0,
        )
        self.assertEqual(
            relatorio["parametros"]["referencia_documental"],
            "202501",
        )

        eventos_apoio = [
            evento
            for evento in relatorio["eventos"]
            if evento["motivo"]
            == "estorno_conciliado_com_documento_de_apoio"
        ]

        self.assertEqual(len(eventos_apoio), 1)
        self.assertFalse(eventos_apoio[0]["bloqueante"])
        self.assertEqual(
            eventos_apoio[0]["referencias_documentais"],
            ["202510"],
        )

        self.assertFalse(relatorio["pronto_para_persistencia"])
        self.assertEqual(resultado["contagens_gravadas"], {})
        self.assertEqual(self.dados, dados_originais)
        self.assertEqual(self.apoio, apoio_original)

    def test_documento_de_outro_pagamento_nao_libera_lote(self):
        self.apoio[0]["numero_nota_pagamento"] = "OUTRO"

        relatorio = self.executar()["relatorio"]

        self.assertFalse(relatorio["aprovado_na_limpeza"])

        motivos = {
            evento["motivo"]
            for evento in relatorio["eventos"]
            if evento["bloqueante"]
        }

        self.assertIn("estorno_orfao", motivos)
        self.assertIn("estado_1_sem_estorno", motivos)

    def test_apoio_anterior_ao_pagamento_bloqueia(self):
        self.apoio[0]["data_estorno_pagamento"] = "2025-01-01"

        relatorio = self.executar()["relatorio"]

        self.assertFalse(relatorio["aprovado_na_limpeza"])

        self.assertTrue(
            any(
                evento["motivo"] == "estorno_anterior_ao_pagamento"
                and evento["bloqueante"]
                for evento in relatorio["eventos"]
            )
        )


if __name__ == "__main__":
    unittest.main()