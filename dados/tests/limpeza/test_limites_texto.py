"""Limites de texto das colunas do banco."""

import unittest

from tests.limpeza import test_fluxo
from app.limpeza.dependencias import _processar
from app.limpeza.preparar_banco import preparar_dados_para_banco


class TestesLimitesTexto(unittest.TestCase):
    def setUp(self):
        exemplo = test_fluxo.TestesFluxo()
        exemplo.setUp()

        self.limpos, relatorio = _processar(
            exemplo.dados,
            exemplo.parametros,
        )

        self.assertTrue(
            relatorio["aprovado_na_limpeza"]
        )

    def test_numero_empenho_com_30_caracteres_e_preservado(self):
        numero = "0" * 29 + "1"
        self.limpos["empenhos"][0]["numero_empenho"] = numero

        preparados = preparar_dados_para_banco(self.limpos)

        self.assertEqual(
            preparados["empenhos"][0]["numero_empenho"],
            numero,
        )

    def test_numero_empenho_acima_de_30_e_rejeitado(self):
        self.limpos["empenhos"][0]["numero_empenho"] = "1" * 31

        with self.assertRaisesRegex(
            ValueError,
            r"numero_empenho.*30",
        ):
            preparar_dados_para_banco(self.limpos)

    def test_status_consulta_acima_de_30_e_rejeitado(self):
        self.limpos["empresas"][0]["status_consulta"] = "x" * 31

        with self.assertRaisesRegex(
            ValueError,
            r"status_consulta.*30",
        ):
            preparar_dados_para_banco(self.limpos)


if __name__ == "__main__":
    unittest.main()