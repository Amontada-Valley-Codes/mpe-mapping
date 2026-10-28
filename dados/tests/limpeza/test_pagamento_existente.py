"""Conciliação com pagamento existente fora do lote atual."""

import copy
import unittest
from datetime import date
from decimal import Decimal

from app.limpeza.chaves import chave_pagamento, gerar_id
from app.limpeza.diagnostico import Diagnostico
from app.limpeza.limpar_estornos import limpar_estornos


class TestesPagamentoExistente(unittest.TestCase):
    def setUp(self):
        base = {
            "codigo_municipio": "004",
            "exercicio_orcamento": "202500",
            "codigo_orgao": "05",
            "codigo_unidade_orcamentaria": "03",
            "data_emissao_empenho": "2025-04-01",
        }

        identidade = {
            **base,
            "numero_empenho": "123",
            "numero_sub_empenho": "001",
            "numero_nota_pagamento": "456",
        }

        # Contexto normalizado fornecido pela integração.
        self.pagamento = {
            **identidade,
            "id_pagamento": gerar_id(
                chave_pagamento(identidade)
            ),
            "data_referencia_doc": "202504",
            "data_nota_pagamento": date(2025, 4, 23),
            "valor_pago": Decimal("100.00"),
            "estado_de_estornado": 1,
            "estornado": True,
        }

        self.estorno = {
            **base,
            "numero_nota_empenho": "123",
            "numero_sub_empenho_nota_pagamento": "001",
            "numero_nota_pagamento": "456",
            "data_referencia_doc": "202510",
            "data_estorno_pagamento": "2025-10-01",
            "justificativa": "DOCUMENTO SINTETICO",
        }

    def test_pagamento_existente_resolve_vinculo_sem_entrar_no_lote(self):
        existentes = [copy.deepcopy(self.pagamento)]
        original = copy.deepcopy(existentes)
        diagnostico = Diagnostico()

        estornos, pagamentos = limpar_estornos(
            [self.estorno],
            [],
            diagnostico,
            pagamentos_existentes=existentes,
        )

        self.assertEqual(len(estornos), 1)
        self.assertEqual(
            estornos[0]["id_pagamento"],
            self.pagamento["id_pagamento"],
        )
        self.assertEqual(
            estornos[0]["data_referencia_doc"],
            "202510",
        )

        # O pagamento antigo não vira pagamento do lote atual.
        self.assertEqual(pagamentos, [])
        self.assertEqual(existentes, original)

        self.assertFalse(
            any(
                evento["bloqueante"]
                for evento in diagnostico.eventos
            ),
            diagnostico.eventos,
        )

    def test_sem_pagamento_existente_estorno_continua_orfao(self):
        diagnostico = Diagnostico()

        limpar_estornos(
            [self.estorno],
            [],
            diagnostico,
        )

        self.assertTrue(
            any(
                evento["motivo"] == "estorno_orfao"
                and evento["bloqueante"]
                for evento in diagnostico.eventos
            )
        )


if __name__ == "__main__":
    unittest.main()