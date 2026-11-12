import logging
import threading
import time
from datetime import datetime

from app.database.empresas_existentes import buscar_empresas_no_banco
from app.database.referencias import NATUREZAS, carregar_municipios
from app.ingestion.ingestao import buscar_dados
from app.ingestion.opencnpj import OpenCNPJBloqueado
from app.limpeza.dependencias import executar_pipeline
from app.utils.cache import limpar_cache_api
from app.utils.controle_ingestao import (
    criar_tabela_controle,
    iniciar_controle,
    registrar_falha,
)
from app.utils.periodos import gerar_periodos_mensais

logger = logging.getLogger(__name__)

# As 7 naturezas do levantamento: constante única, passada à ingestão e conferida na limpeza.
ELEMENTOS_DESPESA = list(NATUREZAS)


def lista_municipio() -> list[str]:
    return [m["codigo_municipio"] for m in carregar_municipios() if m["codigo_ibge"]]


def fluxo_ingestao(
    municipios: list[str] | None = None,
    data_inicial: str = "20260101",
    data_final: str = "20260131",
    pausa_segundos: float = 3.0,
    forcar_reprocessamento: bool = False,
    sinal_parada: threading.Event | None = None,
) -> dict:
    """
    Para cada município e mês: coleta (buscar_dados), limpa, valida e grava
    no banco numa única transação. Mês já concluído é ignorado, a menos que
    forcar_reprocessamento=True (que substitui os pagamentos e estornos do mês).
    Ao final, atualiza os agregados do banco e limpa o cache da API.

    sinal_parada: Event da ingestão automática. Se já estiver ligado quando um
    município/mês falha, é porque outra chamada (ex.: /apagar-banco-dados) pediu
    para essa automação reiniciar — nesse caso, o controle pode ter desaparecido
    no meio desta chamada, e isso é tolerado em vez de virar um segundo erro.
    """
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
    registros_processados = {"empresas": 0, "empenhos": 0, "pagamentos": 0, "estornos": 0}
    falhas = []
    interrompida = None

    logger.info(
        "Iniciando ingestão | Municípios: %d | Meses: %d | Etapas: %d",
        len(municipios),
        len(periodos),
        total_etapas,
    )

    for indice_municipio, municipio in enumerate(municipios):
        for indice_periodo, (ano, mes, inicio_mes, fim_mes, mes_completo) in enumerate(periodos):
            etapa = indice_municipio * len(periodos) + indice_periodo + 1
            iniciado = False

            logger.info(
                "Processando %d/%d | Município: %s | %04d-%02d | %s a %s",
                etapa, total_etapas, municipio, ano, mes, inicio_mes, fim_mes,
            )

            try:
                iniciado = iniciar_controle(
                    municipio, ano, mes, inicio_mes, fim_mes, forcar_reprocessamento,
                )
                if not iniciado:
                    contagem["ignorado"] += 1
                    logger.info("Mês já concluído | Município: %s | %04d-%02d", municipio, ano, mes)
                    continue

                # O ano do orçamento é o do mês consultado; a limpeza confere o recorte das 7 naturezas.
                dados_brutos = buscar_dados(
                    municipio,
                    inicio_mes.strftime("%Y%m%d"),
                    fim_mes.strftime("%Y%m%d"),
                    ano_orcamento=ano,
                    elementos_despesa=ELEMENTOS_DESPESA,
                    empresas_no_banco=buscar_empresas_no_banco,
                )
                resultado = executar_pipeline(
                    dados_brutos,
                    controle={
                        "codigo_municipio": municipio,
                        "ano": ano,
                        "mes": mes,
                        "status": "concluido" if mes_completo else "parcial",
                    },
                )
                relatorio = resultado["relatorio"]
                if resultado["gravado"] is None:
                    raise ValueError(f"Dados não passaram na validação: {relatorio['bloqueios']}")

                status = resultado["status"]
                contagem[status] += 1
                for nome in registros_processados:
                    registros_processados[nome] += resultado["gravado"][nome]

                logger.info(
                    "Persistência concluída | Município: %s | %04d-%02d | Status: %s | %s",
                    municipio, ano, mes, status, resultado["gravado"],
                )

            except OpenCNPJBloqueado as erro:
                # Sem o cadastro dos credores nenhum mês seguinte será coletado: para tudo.
                # O mês atual fica como falha (nada dele foi gravado) e é refeito na próxima carga.
                logger.error("OpenCNPJ bloqueou as consultas (%s); ingestão interrompida", erro)
                if iniciado:
                    try:
                        registrar_falha(
                            municipio, ano, mes, str(erro),
                            ignorar_se_ausente=bool(sinal_parada and sinal_parada.is_set()),
                        )
                    except Exception:
                        logger.exception("Falha ao atualizar controle | Município: %s | %04d-%02d", municipio, ano, mes)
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
                interrompida = {"motivo": str(erro), "municipio": municipio, "ano": ano, "mes": mes}

            except Exception as erro:
                logger.exception("Falha na ingestão | Município: %s | %04d-%02d", municipio, ano, mes)
                if iniciado:
                    try:
                        registrar_falha(
                            municipio, ano, mes, str(erro),
                            ignorar_se_ausente=bool(sinal_parada and sinal_parada.is_set()),
                        )
                    except Exception:
                        logger.exception(
                            "Falha ao atualizar controle | Município: %s | %04d-%02d", municipio, ano, mes,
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
                if iniciado and etapa < total_etapas and pausa_segundos and not interrompida:
                    time.sleep(pausa_segundos)

            if interrompida:
                break

        if interrompida:
            break

    sucesso = sum(contagem.values())
    if contagem["concluido"] or contagem["parcial"] or contagem["sem_dados"]:
        _atualizar_leitura()

    logger.info(
        "Ingestão finalizada | Concluídos: %d | Sem dados: %d | Parciais: %d | Ignorados: %d | Falhas: %d",
        contagem["concluido"], contagem["sem_dados"], contagem["parcial"], contagem["ignorado"], len(falhas),
    )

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
        "interrompida": interrompida,
        "registros_processados": registros_processados,
        "falhas": falhas,
    }


def _atualizar_leitura() -> None:
    """Depois da carga: atualiza os agregados do banco e descarta o cache em memória da API."""
    from app.database.views import atualizar_agregados

    try:
        atualizar_agregados()
    except Exception:
        logger.exception("Falha ao atualizar os agregados; rode: python -m app.database.views")
    limpar_cache_api()
