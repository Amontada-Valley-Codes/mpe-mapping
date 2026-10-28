"""Testes da preparação para o banco, sem conexão PostgreSQL."""

import ast
import copy
import unittest
from datetime import date, datetime
from decimal import Decimal
from pathlib import Path

import test_fluxo

from app.limpeza.dependencias import _processar
from app.limpeza.preparar_banco import (
    MAPEAMENTO,
    preparar_dados_para_banco,
)


CLASSES_TABELAS = {
    "empresas": "Empresa",
    "orgaos": "Orgao",
    "unidades_orcamentarias": "UnidadeOrcamentaria",
    "empenhos": "Empenho",
    "pagamentos": "Pagamento",
    "estornos": "Estorno",
    "pendencias_cadastrais": "PendenciaCadastral",
}


def ler_colunas_dos_modelos():
    """Lê as declarações Column sem importar ou conectar o banco."""
    pasta_dados = Path(__file__).resolve().parents[2]

    caminho = (
        pasta_dados
        / "app"
        / "models"
        / "model.py"
    )

    arvore = ast.parse(
        caminho.read_text(encoding="utf-8")
    )

    classes = {}

    for node in arvore.body:
        if not isinstance(node, ast.ClassDef):
            continue

        colunas = set()

        for declaracao in node.body:
            if not isinstance(declaracao, ast.Assign):
                continue

            chamada = declaracao.value

            if not isinstance(chamada, ast.Call):
                continue

            if not (
                isinstance(chamada.func, ast.Name)
                and chamada.func.id == "Column"
            ):
                continue

            for alvo in declaracao.targets:
                if isinstance(alvo, ast.Name):
                    colunas.add(alvo.id)

        classes[node.name] = colunas

    return {
        tabela: classes[nome_classe]
        for tabela, nome_classe
        in CLASSES_TABELAS.items()
    }


class TestesPrepararBanco(unittest.TestCase):
    def setUp(self):
        """Reutiliza os dados fictícios do teste de fluxo."""
        exemplo = test_fluxo.TestesFluxo()
        exemplo.setUp()

        self.limpos, relatorio = _processar(
            exemplo.dados,
            exemplo.parametros,
        )

        self.assertTrue(
            relatorio["aprovado_na_limpeza"]
        )

    def test_mapeamento_corresponde_aos_modelos(self):
        colunas_reais = ler_colunas_dos_modelos()

        self.assertEqual(
            set(MAPEAMENTO),
            set(colunas_reais),
        )

        for tabela, mapa in MAPEAMENTO.items():
            with self.subTest(tabela=tabela):
                self.assertEqual(
                    set(mapa),
                    colunas_reais[tabela],
                )

    def test_saida_tem_colunas_e_tipos_esperados(self):
        preparados = preparar_dados_para_banco(
            self.limpos
        )

        for tabela, registros in preparados.items():
            for registro in registros:
                self.assertEqual(
                    set(registro),
                    set(MAPEAMENTO[tabela]),
                )

        empenho = preparados["empenhos"][0]
        pagamento = preparados["pagamentos"][0]
        estorno = preparados["estornos"][0]

        self.assertEqual(
            empenho["cnpj"],
            "00111111000100",
        )

        self.assertEqual(
            empenho["codigo_natureza"],
            "33903900",
        )

        self.assertEqual(
            empenho["elemento"],
            "39",
        )

        self.assertEqual(
            pagamento["data_referencia_doc"],
            "202501",
        )

        self.assertIsInstance(
            pagamento["valor_pago"],
            Decimal,
        )

        self.assertIsInstance(
            pagamento["data_nota_pagamento"],
            date,
        )

        self.assertIsInstance(
            estorno["data_estorno_pagamento"],
            date,
        )

        self.assertIsInstance(
            pagamento["estornado"],
            bool,
        )

    def test_preparacao_nao_modifica_dados_limpos(self):
        original = copy.deepcopy(self.limpos)

        preparar_dados_para_banco(
            self.limpos
        )

        self.assertEqual(
            self.limpos,
            original,
        )

    def test_campo_obrigatorio_ausente_interrompe(self):
        self.limpos["pagamentos"][0].pop(
            "data_referencia_doc"
        )

        with self.assertRaisesRegex(
            ValueError,
            "data_referencia_doc",
        ):
            preparar_dados_para_banco(
                self.limpos
            )

    def test_valor_acima_do_numeric_interrompe(self):
        self.limpos["pagamentos"][0]["valor_pago"] = (
            Decimal("10000000000000.00")
        )

        with self.assertRaisesRegex(
            ValueError,
            "NUMERIC",
        ):
            preparar_dados_para_banco(
                self.limpos
            )

    def test_instante_consulta_preserva_fuso(self):
        self.limpos["empresas"][0]["consultado_em"] = (
            "2026-10-27T10:00:00-03:00"
        )

        preparados = preparar_dados_para_banco(
            self.limpos
        )

        instante = preparados["empresas"][0][
            "consultado_em"
        ]

        self.assertIsInstance(
            instante,
            datetime,
        )

        self.assertIsNotNone(
            instante.utcoffset()
        )

    def test_instante_sem_fuso_nao_e_adivinhado(self):
        self.limpos["empresas"][0]["consultado_em"] = (
            "2026-10-27T10:00:00"
        )

        with self.assertRaisesRegex(
            ValueError,
            "fuso",
        ):
            preparar_dados_para_banco(
                self.limpos
            )


if __name__ == "__main__":
    unittest.main()