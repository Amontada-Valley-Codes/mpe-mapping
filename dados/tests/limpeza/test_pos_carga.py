"""Testes do pós-carga sem acesso ao banco ou às APIs."""

import sys
import unittest
from types import SimpleNamespace
from unittest.mock import Mock, patch

from app.service.pos_carga import (
    atualizar_pos_carga,
    limpar_cache_local,
)


class TestesPosCarga(unittest.TestCase):
    def test_views_e_cache_atualizados(self):
        atualizar = Mock()
        limpar = Mock()

        resultado = atualizar_pos_carga(
            atualizar_views=atualizar,
            limpar_cache=limpar,
        )

        atualizar.assert_called_once_with()
        limpar.assert_called_once_with()

        self.assertEqual(
            resultado["status"],
            "concluido",
        )

        self.assertTrue(
            resultado["views_atualizadas"]
        )

        self.assertTrue(
            resultado["cache_limpo"]
        )

        self.assertEqual(
            resultado["pendencias"],
            [],
        )

    @patch("app.service.pos_carga.logger")
    def test_falha_views_ainda_tenta_limpar_cache(self, logger):
        atualizar = Mock(
            side_effect=RuntimeError(
                "Falha fictícia nas views"
            )
        )

        limpar = Mock()

        resultado = atualizar_pos_carga(
            atualizar_views=atualizar,
            limpar_cache=limpar,
        )

        limpar.assert_called_once_with()

        self.assertEqual(
            resultado["status"],
            "pendente",
        )

        self.assertFalse(
            resultado["views_atualizadas"]
        )

        self.assertTrue(
            resultado["cache_limpo"]
        )

        self.assertEqual(
            resultado["pendencias"][0]["etapa"],
            "atualizar_views",
        )

        logger.exception.assert_called_once()

    @patch("app.service.pos_carga.logger")
    def test_falha_cache_nao_desfaz_atualizacao_views(self, logger):
        atualizar = Mock()

        limpar = Mock(
            side_effect=RuntimeError(
                "Falha fictícia no cache"
            )
        )

        resultado = atualizar_pos_carga(
            atualizar_views=atualizar,
            limpar_cache=limpar,
        )

        atualizar.assert_called_once_with()

        self.assertEqual(
            resultado["status"],
            "pendente",
        )

        self.assertTrue(
            resultado["views_atualizadas"]
        )

        self.assertFalse(
            resultado["cache_limpo"]
        )

        self.assertEqual(
            resultado["pendencias"][0]["etapa"],
            "limpar_cache",
        )

        logger.exception.assert_called_once()

    def test_cache_sem_modulo_carregado(self):
        with patch.dict(
            sys.modules,
            {"app.routes.apresentacao": None},
        ):
            resultado = limpar_cache_local()

        self.assertEqual(
            resultado["status"],
            "modulo_nao_carregado",
        )

        self.assertEqual(
            resultado["tabelas"],
            0,
        )

    def test_cache_do_modulo_carregado_e_limpo(self):
        recarregar = Mock(
            return_value={
                "status": "cache limpo",
                "tabelas": 2,
                "preparados": 1,
            }
        )

        modulo_ficticio = SimpleNamespace(
            recarregar_dados=recarregar
        )

        with patch.dict(
            sys.modules,
            {
                "app.routes.apresentacao": modulo_ficticio,
            },
        ):
            resultado = limpar_cache_local()

        recarregar.assert_called_once_with()

        self.assertEqual(
            resultado["tabelas"],
            2,
        )

        self.assertEqual(
            resultado["preparados"],
            1,
        )


if __name__ == "__main__":
    unittest.main()