"""Conciliação com documento de apoio de outra referência."""

import copy
import unittest
from datetime import date
from decimal import Decimal

from app.limpeza.chaves import chave_pagamento, gerar_id
from app.limpeza.diagnostico import Diagnostico
from app.limpeza.limpar_estornos import limpar_estornos


class TestesEstornoEntreMeses(unittest.TestCase):
    def test_documento_de_outubro_concilia_pagamento_de_abril(self):
        base = {
            "codigo_municipio": "004",
            "exercicio_orcamento": "202500",
            "codigo_orgao": "05",
            "codigo_unidade_orcamentaria": "03",
            "data_emissao_empenho": "2025-04-01",
        }

        pagamento_bruto = {
            **base,
            "numero_empenho": "123",
            "numero_sub_empenho": "001",
            "numero_nota_pagamento": "456",
        }

        pagamento = {
            **pagamento_bruto,
            "id_pagamento": gerar_id(
                chave_pagamento(pagamento_bruto)
            ),
            "data_referencia_doc": "202504",
            "data_nota_pagamento": date(2025, 4, 23),
            "valor_pago": Decimal("100.00"),
            "estado_de_estornado": 1,
        }

        documento = {
            **base,
            "numero_nota_empenho": "123",
            "numero_sub_empenho_nota_pagamento": "001",
            "numero_nota_pagamento": "456",
            "data_referencia_doc": "202510",
            "data_estorno_pagamento": "2025-10-01",
            "justificativa": "DOCUMENTO SINTETICO",
        }

        pagamentos = [pagamento]
        apoio = [documento]

        pagamentos_originais = copy.deepcopy(pagamentos)
        apoio_original = copy.deepcopy(apoio)
        diagnostico = Diagnostico()

        estornos_do_lote, conciliados = limpar_estornos(
            [],
            pagamentos,
            diagnostico,
            estornos_apoio=apoio,
        )

        # O documento de outubro serve de evidência.
        # Ele não deve virar um registro do lote de abril.
        self.assertEqual(estornos_do_lote, [])

        self.assertEqual(len(conciliados), 1)
        self.assertTrue(conciliados[0]["estornado"])

        self.assertEqual(
            conciliados[0]["data_referencia_doc"],
            "202504",
        )

        self.assertFalse(
            any(
                evento["bloqueante"]
                for evento in diagnostico.eventos
            ),
            diagnostico.eventos,
        )

        # A conciliação não deve alterar as entradas recebidas.
        self.assertEqual(pagamentos, pagamentos_originais)
        self.assertEqual(apoio, apoio_original)


if __name__ == "__main__":
    unittest.main()