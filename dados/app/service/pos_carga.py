"""Atualizações posteriores ao commit de uma carga de despesas."""

import logging
import sys


logger = logging.getLogger(__name__)


def limpar_cache_local():
    """Limpa o cache da API no processo atual.

    Se o módulo das rotas ainda não foi carregado, seus caches
    também não foram criados, portanto não há o que limpar.

    Em implantação com vários processos, esta função não invalida
    automaticamente o cache dos demais processos.
    """
    modulo = sys.modules.get(
        "app.routes.apresentacao"
    )

    if modulo is None:
        return {
            "status": "modulo_nao_carregado",
            "tabelas": 0,
            "preparados": 0,
        }

    return modulo.recarregar_dados()


def atualizar_pos_carga(
    *,
    atualizar_views=None,
    limpar_cache=None,
):
    """Atualiza views e cache após uma gravação confirmada.

    Falhas são reportadas como pendências posteriores à carga.
    Não anunciam rollback de dados que já foram commitados.

    As funções podem ser substituídas nos testes, sem banco.
    """
    resultado = {
        "views_atualizadas": False,
        "cache_limpo": False,
        "pendencias": [],
    }

    try:
        atualizar = atualizar_views

        if atualizar is None:
            from app.database.views import (
                atualizar_agregados,
            )

            atualizar = atualizar_agregados

        atualizar()
        resultado["views_atualizadas"] = True

    except Exception as erro:
        logger.exception(
            "Carga já gravada, mas a atualização das views falhou"
        )

        resultado["pendencias"].append(
            {
                "etapa": "atualizar_views",
                "erro": str(erro),
            }
        )

    try:
        limpar = (
            limpar_cache
            if limpar_cache is not None
            else limpar_cache_local
        )

        limpar()
        resultado["cache_limpo"] = True

    except Exception as erro:
        logger.exception(
            "Carga já gravada, mas a limpeza do cache falhou"
        )

        resultado["pendencias"].append(
            {
                "etapa": "limpar_cache",
                "erro": str(erro),
            }
        )

    resultado["status"] = (
        "concluido"
        if not resultado["pendencias"]
        else "pendente"
    )

    return resultado