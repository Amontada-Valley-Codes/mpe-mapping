"""Testes de referências documentais com dados sintéticos."""

import unittest

from app.limpeza.diagnostico import (
    ConflitoDuplicidade,
    Diagnostico,
)
from app.limpeza.limpar_empenhos import limpar_empenhos
from app.limpeza.limpar_estornos import limpar_estornos
from app.limpeza.limpar_pagamentos import limpar_pagamentos
from app.limpeza.normalizacao import referencia_documental


class TestesReferencias(unittest.TestCase):
    def setUp(self):
        """Prepara documentos fictícios relacionados pelas chaves."""
        self.base = {
            "codigo_municipio": "004",
            "exercicio_orcamento": "202500",
            "codigo_orgao": "02",
            "codigo_unidade_orcamentaria": "01",
            "data_emissao_empenho": "2025-01-01",
        }

        self.empenho = {
            **self.base,
            "numero_empenho": "123",
            "numero_documento_negociante": "00111111000100",
            "nome_negociante": "EMPRESA FICTÍCIA",
            "codigo_tipo_negociante": "1",
            "codigo_elemento_despesa": "33903900",
            "valor_empenhado": "100.00",
            "data_referencia_doc": "202501",
        }

        self.pagamento = {
            **self.base,
            "numero_empenho": "123",
            "numero_sub_empenho": "0",
            "numero_nota_pagamento": "456",
            "data_nota_pagamento": "2025-01-08",
            "valor_nota_pagamento": "100.00",
            "estado_de_estornado": 1,
            "data_referencia_doc": "202501",
        }

        self.estorno = {
            **self.base,
            "numero_nota_empenho": "123",
            "numero_sub_empenho_nota_pagamento": "0",
            "numero_nota_pagamento": "456",
            "data_estorno_pagamento": "2025-01-10",
            "justificativa": "ESTORNO FICTÍCIO",
            "data_referencia_doc": "202501",
        }

    def test_referencia_valida_e_invalida(self):
        self.assertEqual(
            referencia_documental("202501"),
            "202501",
        )

        for valor in (
            "202513",
            "202500",
            "20251",
            None,
            True,
        ):
            with self.subTest(valor=valor):
                with self.assertRaises(ValueError):
                    referencia_documental(valor)

    def test_tres_documentos_preservam_referencia(self):
        diagnostico = Diagnostico()

        empenhos = limpar_empenhos(
            [self.empenho],
            diagnostico,
        )

        pagamentos = limpar_pagamentos(
            [self.pagamento],
            empenhos,
            diagnostico,
        )

        estornos, pagamentos = limpar_estornos(
            [self.estorno],
            pagamentos,
            diagnostico,
        )

        for colecao in (
            empenhos,
            pagamentos,
            estornos,
        ):
            self.assertEqual(len(colecao), 1)

            self.assertEqual(
                colecao[0]["data_referencia_doc"],
                "202501",
            )

        self.assertTrue(
            pagamentos[0]["estornado"]
        )

        self.assertFalse(
            any(
                evento["bloqueante"]
                for evento in diagnostico.eventos
            )
        )

    def test_empenho_repetido_mantem_maior_referencia(self):
        repetido = dict(
            self.empenho,
            data_referencia_doc="202502",
        )

        for registros in (
            [self.empenho, repetido],
            [repetido, self.empenho],
        ):
            with self.subTest(registros=registros):
                limpos = limpar_empenhos(registros)

                self.assertEqual(len(limpos), 1)

                self.assertEqual(
                    limpos[0]["data_referencia_doc"],
                    "202502",
                )

    def test_pagamento_repetido_conta_uma_vez(self):
        empenhos = limpar_empenhos(
            [self.empenho]
        )

        repetido = dict(
            self.pagamento,
            data_referencia_doc="202502",
        )

        pagamentos = limpar_pagamentos(
            [self.pagamento, repetido],
            empenhos,
        )

        self.assertEqual(len(pagamentos), 1)

        self.assertEqual(
            pagamentos[0]["data_referencia_doc"],
            "202502",
        )

    def test_referencia_diferente_nao_esconde_conflito(self):
        empenhos = limpar_empenhos(
            [self.empenho]
        )

        conflitante = dict(
            self.pagamento,
            data_referencia_doc="202502",
            valor_nota_pagamento="999.00",
        )

        with self.assertRaises(ConflitoDuplicidade):
            limpar_pagamentos(
                [self.pagamento, conflitante],
                empenhos,
            )

    def test_referencia_ausente_rejeita_registro(self):
        registro = dict(self.empenho)
        registro.pop("data_referencia_doc")

        diagnostico = Diagnostico()

        limpos = limpar_empenhos(
            [registro],
            diagnostico,
        )

        self.assertEqual(limpos, [])

        self.assertTrue(
            any(
                evento["bloqueante"]
                for evento in diagnostico.eventos
            )
        )


if __name__ == "__main__":
    unittest.main()