"""Testes básicos da normalização e das chaves da limpeza."""

import unittest
from datetime import date
from decimal import Decimal

from app.limpeza.chaves import (
    chave_empenho,
    chave_pagamento,
    id_empenho,
)
from app.limpeza.normalizacao import (
    cnpj,
    codigo,
    data,
    exercicio,
    moeda,
)


class TestesBasicos(unittest.TestCase):
    def setUp(self):
        """Prepara um registro sintético para os testes."""
        self.empenho = {
            "codigo_municipio": "004",
            "exercicio_orcamento": "202500",
            "codigo_orgao": "02",
            "codigo_unidade_orcamentaria": "01 ",
            "data_emissao_empenho": "2025-12-10T00:00:00",
            "numero_empenho": "123",
        }

    def test_codigo_preserva_zeros(self):
        self.assertEqual(
            codigo("4", largura=3),
            "004",
        )

        self.assertEqual(
            codigo("02"),
            "02",
        )

    def test_exercicio_sim(self):
        self.assertEqual(
            exercicio("202500"),
            2025,
        )

        with self.assertRaises(ValueError):
            exercicio("202501")

    def test_data_normalizada(self):
        self.assertEqual(
            data("2025-12-10T00:00:00"),
            date(2025, 12, 10),
        )

        with self.assertRaises(ValueError):
            data("2025-02-30")

    def test_dinheiro_decimal(self):
        self.assertIsInstance(
            moeda("720.00"),
            Decimal,
        )

        self.assertEqual(
            moeda(0.1) + moeda(0.2),
            Decimal("0.3"),
        )

    def test_dinheiro_invalido(self):
        for valor in (
            "-1",
            "NaN",
            "Infinity",
            "1.001",
            None,
            True,
        ):
            with self.subTest(valor=valor):
                with self.assertRaises(ValueError):
                    moeda(valor)

    def test_cnpj_preserva_zero_inicial(self):
        # Documento sintético: teste de formato, não de cadastro.
        self.assertEqual(
            cnpj("00.111.111/0001-00"),
            "00111111000100",
        )

        with self.assertRaises(ValueError):
            cnpj("00111111000100x")

    def test_identidade_estavel_do_empenho(self):
        equivalente = dict(
            self.empenho,
            codigo_municipio=4,
            exercicio_orcamento=2025,
            data_emissao_empenho="2025-12-10",
            codigo_unidade_orcamentaria="01",
        )

        self.assertEqual(
            id_empenho(self.empenho),
            id_empenho(equivalente),
        )

        outro_orgao = dict(
            self.empenho,
            codigo_orgao="03",
        )

        self.assertNotEqual(
            id_empenho(self.empenho),
            id_empenho(outro_orgao),
        )

        with self.assertRaises(ValueError):
            chave_empenho(
                dict(
                    self.empenho,
                    numero_empenho=None,
                )
            )

    def test_pagamento_tem_oito_campos(self):
        pagamento = dict(
            self.empenho,
            numero_sub_empenho=0,
            numero_nota_pagamento="456",
        )

        chave = chave_pagamento(pagamento)

        self.assertEqual(len(chave), 8)
        self.assertEqual(chave[6], "0")
        self.assertEqual(chave[7], "456")


if __name__ == "__main__":
    unittest.main()