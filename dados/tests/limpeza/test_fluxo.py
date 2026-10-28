"""Testes do pipeline com documentos inteiramente sintéticos."""

import copy
import unittest

from app.limpeza.constantes import ELEMENTOS_DESPESA
from app.limpeza.dependencias import executar_pipeline


class TestesFluxo(unittest.TestCase):
    def setUp(self):
        """Prepara uma despesa fictícia com pagamento estornado."""
        base = {
            "codigo_municipio": "004",
            "exercicio_orcamento": "202500",
            "codigo_orgao": "02",
            "codigo_unidade_orcamentaria": "01",
            "data_emissao_empenho": "2025-01-01",
            "data_referencia_doc": "202501",
        }

        empenho = {
            **base,
            "numero_empenho": "123",
            "numero_documento_negociante": "00111111000100",
            "codigo_tipo_negociante": "1",
            "nome_negociante": "EMPRESA FICTÍCIA",
            "codigo_elemento_despesa": "33903900",
            "valor_empenhado": "100.00",
        }

        pagamento = {
            **base,
            "numero_empenho": "123",
            "numero_sub_empenho": "0",
            "numero_nota_pagamento": "1",
            "data_nota_pagamento": "2025-01-08",
            "valor_nota_pagamento": "60.00",
            "estado_de_estornado": 0,
        }

        pagamento_estornado = {
            **pagamento,
            "numero_nota_pagamento": "2",
            "valor_nota_pagamento": "40.00",
            "estado_de_estornado": 1,
        }

        estorno = {
            **base,
            "numero_nota_empenho": "123",
            "numero_sub_empenho_nota_pagamento": "0",
            "numero_nota_pagamento": "2",
            "data_estorno_pagamento": "2025-01-10",
            "justificativa": "ESTORNO FICTÍCIO",
        }

        orgao = {
            "codigo_municipio": "004",
            "exercicio_orcamento": "202500",
            "codigo_orgao": "02",
            "nome_orgao": "SECRETARIA FICTÍCIA",
            "codigo_tipo_unidade": "01",
        }

        unidade = {
            "codigo_municipio": "004",
            "exercicio_orcamento": "202500",
            "codigo_orgao": "02",
            "codigo_unidade_orcamentaria": "01",
            "nome_unidade": "UNIDADE FICTÍCIA",
        }

        empresa = {
            "cnpj": "00111111000100",
            "razao_social": "EMPRESA FICTÍCIA",
            "porte_empresa": "Microempresa (ME)",
            "opcao_mei": "N",
            "status_consulta": "sucesso",
        }

        self.dados = {
            "empenhos": [empenho],
            "pagamentos": [
                pagamento,
                pagamento_estornado,
            ],
            "estornos": [estorno],
            "orgaos": [orgao],
            "unidades_orcamentarias": [unidade],
            "empresas": [empresa],
            "pendencias": [],
        }

        self.parametros = {
            "codigo_municipio": "004",
            "ano_orcamento": 2025,
            "data_inicio": "20250101",
            "data_fim": "20250131",
            "elementos_despesa": list(ELEMENTOS_DESPESA),
        }

    def executar(self):
        """Executa a simulação sem banco ou chamadas de rede."""
        return executar_pipeline(
            self.dados,
            parametros=self.parametros,
            simular=True,
        )

    def test_totais_sem_duplo_desconto(self):
        resultado = self.executar()
        relatorio = resultado["relatorio"]

        self.assertTrue(
            relatorio["aprovado_na_limpeza"]
        )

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
            relatorio["por_porte"]["ME"][
                "valor_pago_liquido"
            ],
            "60.00",
        )

        self.assertFalse(
            relatorio["pronto_para_persistencia"]
        )

        self.assertEqual(
            resultado["contagens_gravadas"],
            {},
        )

    def test_duplicata_identica_nao_aumenta_total(self):
        self.dados["pagamentos"].append(
            copy.deepcopy(
                self.dados["pagamentos"][0]
            )
        )

        relatorio = self.executar()["relatorio"]

        self.assertTrue(
            relatorio["aprovado_na_limpeza"]
        )

        self.assertEqual(
            relatorio["totais"]["valor_pago_liquido"],
            "60.00",
        )

        self.assertEqual(
            relatorio["contagens_limpas"]["pagamentos"],
            2,
        )

    def test_duplicata_conflitante_interrompe(self):
        conflitante = dict(
            self.dados["pagamentos"][0],
            valor_nota_pagamento="999.00",
        )

        self.dados["pagamentos"].append(
            conflitante
        )

        relatorio = self.executar()["relatorio"]

        self.assertEqual(
            relatorio["status"],
            "falha_conflito",
        )

        self.assertFalse(
            relatorio["aprovado_na_limpeza"]
        )

        self.assertIsNone(
            relatorio["totais"]
        )

    def test_estado_estornado_sem_documento_bloqueia(self):
        self.dados["estornos"] = []

        relatorio = self.executar()["relatorio"]

        self.assertFalse(
            relatorio["aprovado_na_limpeza"]
        )

        motivos = {
            evento["motivo"]
            for evento in relatorio["eventos"]
        }

        self.assertIn(
            "estado_1_sem_estorno",
            motivos,
        )

    def test_empresa_pendente_nao_presume_porte(self):
        empresa = self.dados["empresas"][0]

        empresa["status_consulta"] = "timeout"
        empresa["razao_social"] = None

        relatorio = self.executar()["relatorio"]

        self.assertTrue(
            relatorio["aprovado_na_limpeza"]
        )

        self.assertEqual(
            relatorio["contagens_limpas"]["empresas"],
            1,
        )

        self.assertEqual(
            relatorio["pendencias_cadastrais"]["quantidade"],
            1,
        )

        self.assertEqual(
            relatorio["por_porte"]["NÃO INFORMADO"][
                "valor_pago_liquido"
            ],
            "60.00",
        )

    def test_empenho_sem_empresa_bloqueia(self):
        self.dados["empresas"] = []

        relatorio = self.executar()["relatorio"]

        self.assertFalse(
            relatorio["aprovado_na_limpeza"]
        )

        self.assertEqual(
            relatorio["relacionamentos"][
                "empenhos_sem_empresa"
            ]["quantidade"],
            1,
        )


if __name__ == "__main__":
    unittest.main()