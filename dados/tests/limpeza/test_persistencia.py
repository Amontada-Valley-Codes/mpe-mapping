"""Testes da integração com persistência sem acessar o banco."""

import unittest
from decimal import Decimal
from unittest.mock import Mock

import test_fluxo

from app.limpeza.dependencias import executar_pipeline
from app.limpeza.persistencia import PersistenciaBanco


class TestesPersistencia(unittest.TestCase):
    def setUp(self):
        """Prepara dados fictícios e substitui as funções de gravação."""
        exemplo = test_fluxo.TestesFluxo()
        exemplo.setUp()

        self.dados = exemplo.dados
        self.parametros = exemplo.parametros

        self.salvar = Mock()
        self.registrar = Mock()

        self.controle = {
            "codigo_municipio": "004",
            "ano": 2025,
            "mes": 1,
            "status": "concluido",
        }

        self.persistencia = PersistenciaBanco(
            self.controle,
            salvar_despesas=self.salvar,
            registrar_relatorio=self.registrar,
        )

    def executar(self, *, simular=False):
        """Executa o pipeline com as funções simuladas."""
        return executar_pipeline(
            self.dados,
            parametros=self.parametros,
            persistencia=self.persistencia,
            simular=simular,
        )

    def test_aprovado_chama_gravacao_do_lote(self):
        resultado = self.executar()

        self.salvar.assert_called_once()
        self.registrar.assert_not_called()

        self.assertTrue(
            resultado["relatorio"]["pronto_para_persistencia"]
        )

        self.assertEqual(
            resultado["contagens_gravadas"]["pagamentos"],
            2,
        )

        argumentos = self.salvar.call_args.kwargs

        self.assertEqual(
            argumentos["controle"],
            self.controle,
        )

        self.assertFalse(
            argumentos["atualizar_views"]
        )

    def test_relatorio_envia_dinheiro_como_decimal(self):
        self.executar()

        relatorio = self.salvar.call_args.kwargs[
            "relatorio"
        ]

        self.assertEqual(
            relatorio["valor_pago_liquido"],
            Decimal("60.00"),
        )

        self.assertIsInstance(
            relatorio["valor_pago_liquido"],
            Decimal,
        )

        self.assertEqual(
            relatorio["quantidade_pagamentos_orfaos"],
            0,
        )

        self.assertEqual(
            relatorio["quantidade_divergencias_estorno"],
            0,
        )

    def test_reprovado_grava_somente_relatorio(self):
        self.dados["estornos"] = []

        resultado = self.executar()

        self.salvar.assert_not_called()
        self.registrar.assert_called_once()

        self.assertFalse(
            resultado["relatorio"]["pronto_para_persistencia"]
        )

        self.assertEqual(
            resultado["contagens_gravadas"],
            {},
        )

        argumentos = self.registrar.call_args.kwargs

        self.assertFalse(
            argumentos["aprovado"]
        )

        relatorio = self.registrar.call_args.args[0]

        self.assertEqual(
            relatorio["quantidade_divergencias_estorno"],
            1,
        )

    def test_conflito_registra_falha_sem_inventar_totais(self):
        conflitante = dict(
            self.dados["pagamentos"][0],
            valor_nota_pagamento="999.00",
        )

        self.dados["pagamentos"].append(
            conflitante
        )

        resultado = self.executar()

        self.salvar.assert_not_called()
        self.registrar.assert_called_once()

        self.assertEqual(
            resultado["relatorio"]["status"],
            "falha_conflito",
        )

        relatorio = self.registrar.call_args.args[0]

        self.assertIsNone(
            relatorio["valor_pago_liquido"]
        )

        self.assertIsNone(
            relatorio["quantidade_pagamentos_orfaos"]
        )

    def test_simulacao_nao_chama_nenhuma_gravacao(self):
        resultado = self.executar(
            simular=True
        )

        self.salvar.assert_not_called()
        self.registrar.assert_not_called()

        self.assertEqual(
            resultado["contagens_gravadas"],
            {},
        )

    def test_mes_do_controle_diferente_bloqueia(self):
        controle_incorreto = dict(
            self.controle,
            mes=2,
        )

        self.persistencia = PersistenciaBanco(
            controle_incorreto,
            salvar_despesas=self.salvar,
            registrar_relatorio=self.registrar,
        )

        with self.assertRaisesRegex(
            ValueError,
            "Referência documental",
        ):
            self.executar()

        self.salvar.assert_not_called()
        self.registrar.assert_not_called()

    def test_erro_de_gravacao_nao_retorna_sucesso(self):
        self.salvar.side_effect = RuntimeError(
            "Falha simulada na gravação"
        )

        with self.assertRaisesRegex(
            RuntimeError,
            "Falha simulada",
        ):
            self.executar()

        self.salvar.assert_called_once()
        self.registrar.assert_not_called()

    def test_controle_invalido_e_rejeitado(self):
        for mes in (
            0,
            13,
            True,
            "1",
        ):
            with self.subTest(mes=mes):
                with self.assertRaises(ValueError):
                    PersistenciaBanco(
                        dict(
                            self.controle,
                            mes=mes,
                        ),
                        salvar_despesas=self.salvar,
                        registrar_relatorio=self.registrar,
                    )


if __name__ == "__main__":
    unittest.main()