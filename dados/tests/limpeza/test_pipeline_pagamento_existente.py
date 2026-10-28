"""Pipeline com estorno ligado a pagamento já armazenado."""

import copy
import unittest
from decimal import Decimal

from tests.limpeza import test_pagamento_existente
from app.limpeza.constantes import ELEMENTOS_DESPESA
from app.limpeza.dependencias import executar_pipeline


class TestesPipelinePagamentoExistente(unittest.TestCase):
    def setUp(self):
        exemplo = test_pagamento_existente.TestesPagamentoExistente()
        exemplo.setUp()

        self.existentes = [copy.deepcopy(exemplo.pagamento)]

        self.dados = {
            "empenhos": [],
            "pagamentos": [],
            "estornos": [copy.deepcopy(exemplo.estorno)],
            "orgaos": [],
            "unidades_orcamentarias": [],
            "empresas": [],
            "pendencias": [],
        }

        self.parametros = {
            "codigo_municipio": "004",
            "ano_orcamento": 2025,
            "data_inicio": "20251001",
            "data_fim": "20251031",
            "elementos_despesa": list(ELEMENTOS_DESPESA),
        }

    def executar(self):
        return executar_pipeline(
            self.dados,
            parametros=self.parametros,
            pagamentos_existentes=self.existentes,
            simular=True,
        )

    def test_contexto_resolve_vinculo_sem_recontar_pagamento(self):
        dados_originais = copy.deepcopy(self.dados)
        existentes_originais = copy.deepcopy(self.existentes)

        resultado = self.executar()
        relatorio = resultado["relatorio"]

        self.assertTrue(
            relatorio["aprovado_na_limpeza"],
            relatorio["eventos"],
        )

        self.assertEqual(
            relatorio["relacionamentos"]["estornos_orfaos"][
                "quantidade"
            ],
            0,
        )

        self.assertEqual(
            relatorio["contagens_limpas"]["estornos"],
            1,
        )
        self.assertEqual(
            relatorio["contagens_limpas"]["pagamentos"],
            0,
        )

        # Esses totais descrevem os pagamentos do lote atual.
        # O pagamento antigo não pode ser contado novamente.
        for campo in (
            "valor_pago_bruto",
            "valor_estornado",
            "valor_pago_liquido",
        ):
            self.assertEqual(
                Decimal(relatorio["totais"][campo]),
                Decimal("0.00"),
            )

        self.assertEqual(resultado["contagens_gravadas"], {})
        self.assertFalse(relatorio["pronto_para_persistencia"])
        self.assertEqual(self.dados, dados_originais)
        self.assertEqual(self.existentes, existentes_originais)

    def test_sem_contexto_estorno_permanece_orfao(self):
        self.existentes = []

        relatorio = self.executar()["relatorio"]

        self.assertFalse(relatorio["aprovado_na_limpeza"])
        self.assertEqual(
            relatorio["relacionamentos"]["estornos_orfaos"][
                "quantidade"
            ],
            1,
        )

    def test_pagamento_que_exige_atualizacao_bloqueia(self):
        self.existentes[0]["estornado"] = False

        relatorio = self.executar()["relatorio"]

        self.assertFalse(relatorio["aprovado_na_limpeza"])
        self.assertTrue(
            any(
                evento["motivo"]
                == "pagamento_existente_requer_atualizacao"
                and evento["bloqueante"]
                for evento in relatorio["eventos"]
            )
        )

    def test_estado_invalido_no_contexto_bloqueia(self):
        self.existentes[0]["estado_de_estornado"] = "invalido"

        relatorio = self.executar()["relatorio"]

        self.assertFalse(relatorio["aprovado_na_limpeza"])
        self.assertTrue(
            any(
                evento["motivo"] == "contexto_rejeitado"
                and evento["bloqueante"]
                for evento in relatorio["eventos"]
            )
        )


if __name__ == "__main__":
    unittest.main()