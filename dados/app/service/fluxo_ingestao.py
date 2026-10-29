import logging
import time
import json
from pathlib import Path
from collections import defaultdict
from datetime import datetime
from decimal import Decimal

from app.utils.controle_ingestao import (
    criar_tabela_controle,
    iniciar_controle,
    registrar_falha,
)
from app.database.loader import salvar_no_banco
from app.database.empresas_existentes import buscar_empresas_no_banco
from app.ingestion.ingestao import buscar_dados
from app.utils.periodos import gerar_periodos_mensais
from app.limpeza.dependencias import executar_pipeline

logger = logging.getLogger(__name__)


def verificar_duplicados(itens: list[dict]) -> list[list[dict]]:
    grupos = defaultdict(list)

    for item in itens:
        chave = (
            item["codigo_municipio"],
            item["numero_licitacao"],
            " ".join(item["descricao_item"].upper().split()),
            item["unidade_medida"],
            Decimal(str(item["quantidade"])),
            Decimal(str(item["valor_unitario"])),
            Decimal(str(item["valor_vencedor"])),
            item["cnpj_vencedor"],
        )
        grupos[chave].append(item)

    return [grupo for grupo in grupos.values() if len(grupo) > 1]


def lista_municipio() -> list[str]:
    caminho = Path("municipios.json")

    with caminho.open("r", encoding="utf-8") as arquivo:
        dados = json.load(arquivo)

    return [
        municipio["codigo_municipio"]
        for municipio in dados["elements"]
        if municipio.get("codigo_municipio_ibge")
    ]


def fluxo_ingestao(
    municipios: list[str] | None = None,
    data_inicial: str = "20260101",
    data_final: str = "20260131",
    pausa_segundos: float = 3.0,
    forcar_reprocessamento: bool = False,
) -> dict:

    if not municipios:
        municipios = lista_municipio()

    if not municipios:
        raise ValueError("Nenhum município encontrado.")

    if pausa_segundos < 0:
        raise ValueError("A pausa não pode ser negativa.")

    municipios = list(dict.fromkeys(str(m).strip().zfill(3) for m in municipios))

    if any(not m.isdigit() or len(m) != 3 for m in municipios):
        raise ValueError("Os códigos dos municípios devem ter 3 dígitos.")

    try:
        inicio = datetime.strptime(data_inicial, "%Y%m%d").date()
        fim = datetime.strptime(data_final, "%Y%m%d").date()
    except ValueError as erro:
        raise ValueError("Informe datas válidas no formato AAAAMMDD.") from erro

    if inicio > fim:
        raise ValueError("A data inicial não pode ser maior que a final.")

    criar_tabela_controle()
    periodos = list(gerar_periodos_mensais(inicio, fim))
    total_etapas = len(municipios) * len(periodos)

    contagem = {"concluido": 0, "sem_dados": 0, "parcial": 0, "ignorado": 0}
    registros_processados = {"empresas": 0, "itens_licitacao": 0, "dotacoes": 0}
    falhas = []

    logger.info(
        "Iniciando ingestão | Municípios: %d | Meses: %d | Etapas: %d",
        len(municipios),
        len(periodos),
        total_etapas,
    )

    for indice_municipio, municipio in enumerate(municipios):
        for indice_periodo, (ano, mes, inicio_mes, fim_mes, mes_completo) in enumerate(
            periodos
        ):
            etapa = indice_municipio * len(periodos) + indice_periodo + 1
            iniciado = False

            logger.info(
                "Processando %d/%d | Município: %s | %04d-%02d | %s a %s",
                etapa,
                total_etapas,
                municipio,
                ano,
                mes,
                inicio_mes,
                fim_mes,
            )

            try:
                iniciado = iniciar_controle(
                    municipio,
                    ano,
                    mes,
                    inicio_mes,
                    fim_mes,
                    forcar_reprocessamento,
                )
                if not iniciado:
                    contagem["ignorado"] += 1
                    logger.info(
                        "Mês já concluído | Município: %s | %04d-%02d",
                        municipio,
                        ano,
                        mes,
                    )
                    continue

                dados_brutos = buscar_dados(
                    municipio,
                    inicio_mes.strftime("%Y%m%d"),
                    fim_mes.strftime("%Y%m%d"),
                    empresas_no_banco=buscar_empresas_no_banco,
                )
                dados_limpos, relatorio = executar_pipeline(dados_brutos)

                if not relatorio.get("pronto_para_persistencia", False):
                    raise ValueError(f"Dados não passaram na validação: {relatorio}")

                empresas = dados_limpos["empresas"]
                itens = dados_limpos["itens_licitacao"]
                dotacoes = dados_limpos["dotacoes"]

                duplicados = verificar_duplicados(itens)
                if duplicados:
                    logger.warning(
                        "Possíveis duplicados | Município: %s | %04d-%02d | Grupos: %d",
                        municipio,
                        ano,
                        mes,
                        len(duplicados),
                    )

                sem_vinculo = 0
                for item in itens:
                    if not item["tem_empresa_vinculada"]:
                        sem_vinculo += 1
                        item["cnpj_vencedor"] = None

                if sem_vinculo:
                    logger.warning(
                        "Itens sem empresa vinculada | Município: %s | %04d-%02d | Total: %d",
                        municipio,
                        ano,
                        mes,
                        sem_vinculo,
                    )

                tem_dados = bool(empresas or itens or dotacoes)
                status = (
                    "parcial"
                    if not mes_completo
                    else "concluido" if tem_dados else "sem_dados"
                )

                salvar_no_banco(
                    dados_limpos,
                    controle={
                        "codigo_municipio": municipio,
                        "ano": ano,
                        "mes": mes,
                        "status": status,
                    },
                )

                contagem[status] += 1
                registros_processados["empresas"] += len(empresas)
                registros_processados["itens_licitacao"] += len(itens)
                registros_processados["dotacoes"] += len(dotacoes)

                logger.info(
                    "Persistência concluída | Município: %s | %04d-%02d | Status: %s | Empresas: %d | Itens: %d | Dotações: %d",
                    municipio,
                    ano,
                    mes,
                    status,
                    len(empresas),
                    len(itens),
                    len(dotacoes),
                )

            except Exception as erro:
                logger.exception(
                    "Falha na ingestão | Município: %s | %04d-%02d", municipio, ano, mes
                )
                if iniciado:
                    try:
                        registrar_falha(municipio, ano, mes, str(erro))
                    except Exception:
                        logger.exception(
                            "Falha ao atualizar controle | Município: %s | %04d-%02d",
                            municipio,
                            ano,
                            mes,
                        )

                falhas.append(
                    {
                        "municipio": municipio,
                        "ano": ano,
                        "mes": mes,
                        "data_inicio": inicio_mes.strftime("%Y%m%d"),
                        "data_fim": fim_mes.strftime("%Y%m%d"),
                        "erro": str(erro),
                    }
                )

            finally:
                if iniciado and etapa < total_etapas and pausa_segundos:
                    time.sleep(pausa_segundos)

    logger.info(
        "Ingestão finalizada | Concluídos: %d | Sem dados: %d | Parciais: %d | Ignorados: %d | Falhas: %d",
        contagem["concluido"],
        contagem["sem_dados"],
        contagem["parcial"],
        contagem["ignorado"],
        len(falhas),
    )

    sucesso = sum(contagem.values())
    status_geral = "sucesso" if not falhas else "parcial" if sucesso else "erro"
    return {
        "status": status_geral,
        "municipios": municipios,
        "periodo": {"inicio": data_inicial, "fim": data_final},
        "total_etapas": total_etapas,
        "etapas_concluidas": contagem["concluido"],
        "etapas_sem_dados": contagem["sem_dados"],
        "etapas_parciais": contagem["parcial"],
        "etapas_ignoradas": contagem["ignorado"],
        "total_falhas": len(falhas),
        "registros_processados": registros_processados,
        "falhas": falhas,
    }
