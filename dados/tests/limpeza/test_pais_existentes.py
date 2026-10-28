"""Relacionamentos com pais existentes fora do lote atual."""

import copy
import unittest

from tests.limpeza import test_fluxo
from app.limpeza.dependencias import (
    _processar,
    executar_pipeline,
)


class TestesPaisExistentes(unittest.TestCase):
    def setUp(self):
        exemplo = test_fluxo.TestesFluxo()
        exemplo.setUp()

        self.parametros = copy.deepcopy(exemplo.parametros)

        limpos, relatorio = _processar(
            exemplo.dados,
            exemplo.parametros,
        )

        self.assertTrue(relatorio["aprovado_na_limpeza"])

        # Simula registros normalizados fornecidos pela integração.
        self.pais = {
            nome: copy.deepcopy(limpos[nome])
            for nome in (
                "empenhos",
                "empresas",
                "orgaos",
                "unidades_orcamentarias",
            )
        }

        self.dados = copy.deepcopy(exemplo.dados)

        # Esses pais já estão armazenados, não são carga nova.
        for nome in self.pais:
            self.dados[nome] = []

    def executar(self):
        return executar_pipeline(
            self.dados,
            parametros=self.parametros,
            pais_existentes=self.pais,
            simular=True,
        )

    def test_pais_resolvem_vinculos_sem_entrar_na_carga(self):
        dados_originais = copy.deepcopy(self.dados)
        pais_originais = copy.deepcopy(self.pais)

        resultado = self.executar()
        relatorio = resultado["relatorio"]

        self.assertTrue(
            relatorio["aprovado_na_limpeza"],
            relatorio["eventos"],
        )

        for nome in self.pais:
            self.assertEqual(
                relatorio["contagens_limpas"][nome],
                0,
            )

        for relacionamento in relatorio["relacionamentos"].values():
            self.assertEqual(relacionamento["quantidade"], 0)

        # Empenho antigo não aumenta o empenhado do lote.
        # Pagamentos novos continuam compondo os totais.
        self.assertEqual(
            relatorio["totais"],
            {
                "valor_empenhado": "0.00",
                "valor_pago_bruto": "100.00",
                "valor_estornado": "40.00",
                "valor_pago_liquido": "60.00",
            },
        )

        # O contexto também precisa permitir a classificação.
        self.assertEqual(
            relatorio["por_porte"]["ME"]["valor_pago_liquido"],
            "60.00",
        )

        self.assertEqual(resultado["contagens_gravadas"], {})
        self.assertEqual(self.dados, dados_originais)
        self.assertEqual(self.pais, pais_originais)

    def test_sem_pais_o_lote_permanece_bloqueado(self):
        self.pais = {}

        relatorio = self.executar()["relatorio"]

        self.assertFalse(relatorio["aprovado_na_limpeza"])

        self.assertGreater(
            relatorio["relacionamentos"]["pagamentos_orfaos"][
                "quantidade"
            ],
            0,
        )


if __name__ == "__main__":
    unittest.main()