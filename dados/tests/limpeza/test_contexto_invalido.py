"""Contexto inválido deve gerar relatório e impedir gravação."""

import copy
import unittest
from unittest.mock import Mock

from tests.limpeza import test_pipeline_pagamento_existente
from app.limpeza.dependencias import executar_pipeline


class TestesContextoInvalido(unittest.TestCase):
    def setUp(self):
        exemplo = (
            test_pipeline_pagamento_existente
            .TestesPipelinePagamentoExistente()
        )
        exemplo.setUp()

        self.dados = copy.deepcopy(exemplo.dados)
        self.parametros = copy.deepcopy(exemplo.parametros)
        self.existentes = copy.deepcopy(exemplo.existentes)
        self.persistencia = Mock()

    def conferir_reprovacao(self):
        resultado = executar_pipeline(
            self.dados,
            parametros=self.parametros,
            pagamentos_existentes=self.existentes,
            persistencia=self.persistencia,
        )

        relatorio = resultado["relatorio"]

        self.assertFalse(relatorio["aprovado_na_limpeza"])
        self.assertFalse(relatorio["pronto_para_persistencia"])
        self.assertEqual(resultado["contagens_gravadas"], {})

        self.assertTrue(
            any(
                evento["colecao"] == "pagamentos_existentes"
                and evento["motivo"] == "contexto_rejeitado"
                and evento["bloqueante"]
                for evento in relatorio["eventos"]
            )
        )

        self.persistencia.preparar.assert_not_called()
        self.persistencia.salvar_lote.assert_not_called()
        self.persistencia.salvar_relatorio_falha.assert_called_once()

        relatorio_enviado = (
            self.persistencia.salvar_relatorio_falha
            .call_args.args[0]
        )
        self.assertEqual(relatorio_enviado, relatorio)

    def test_id_incorreto_gera_relatorio_de_falha(self):
        self.existentes[0]["id_pagamento"] = "0" * 40
        self.conferir_reprovacao()

    def test_chave_incompleta_gera_relatorio_de_falha(self):
        self.existentes[0].pop("numero_empenho")
        self.conferir_reprovacao()


if __name__ == "__main__":
    unittest.main()