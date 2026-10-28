"""Regressões para os códigos alfanuméricos observados no TCE."""

import unittest

from app.limpeza.chaves import chave_empenho
from app.limpeza.diagnostico import Diagnostico
from app.limpeza.limpar_orgaos import limpar_orgaos
from app.limpeza.normalizacao import (
    codigo,
    codigo_administrativo,
)


class TestesCodigosAdministrativos(unittest.TestCase):
    def test_cadastro_aa_e_preservado(self):
        orgao = {
            "codigo_municipio": "004",
            "exercicio_orcamento": 202500,
            "codigo_orgao": "AA",
            "nome_orgao": "Prefeitura Municipal",
            "codigo_tipo_unidade": "00",
        }

        unidade = {
            "codigo_municipio": "004",
            "exercicio_orcamento": 202500,
            "codigo_orgao": "AA",
            "codigo_unidade_orcamentaria": "AA  ",
            "nome_unidade": "Prefeitura Municipal",
        }

        diagnostico = Diagnostico()

        orgaos, unidades = limpar_orgaos(
            [orgao],
            [unidade],
            diagnostico,
        )

        self.assertEqual(len(orgaos), 1)
        self.assertEqual(len(unidades), 1)

        self.assertEqual(
            orgaos[0]["codigo_orgao"],
            "AA",
        )

        self.assertEqual(
            unidades[0]["codigo_unidade_orcamentaria"],
            "AA",
        )

        self.assertEqual(
            diagnostico.eventos,
            [],
        )

    def test_chave_aceita_letras_e_preserva_zeros(self):
        registro = {
            "codigo_municipio": "004",
            "exercicio_orcamento": 202500,
            "codigo_orgao": "AA ",
            "codigo_unidade_orcamentaria": "01  ",
            "data_emissao_empenho": "2025-01-01",
            "numero_empenho": "00123",
        }

        self.assertEqual(
            chave_empenho(registro),
            (
                "004",
                "2025",
                "AA",
                "01",
                "2025-01-01",
                "00123",
            ),
        )

    def test_invalidados_sem_relaxar_codigo_municipal(self):
        for valor in (
            None,
            "",
            "A A",
            "AA!",
            "ABCDEFGHIJK",
            True,
        ):
            with self.subTest(valor=valor):
                with self.assertRaises(ValueError):
                    codigo_administrativo(valor)

        with self.assertRaises(ValueError):
            codigo("AA", largura=3)


if __name__ == "__main__":
    unittest.main()