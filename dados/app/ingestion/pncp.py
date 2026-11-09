import logging
import re
import time
from datetime import datetime
from typing import Any
logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
import requests
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry


logger = logging.getLogger(__name__)

URL_PNCP = "https://pncp.gov.br/api/consulta/v1/contratacoes/publicacao"
URL_PNCP_PROPOSTAS = ("https://pncp.gov.br/api/consulta/v1/contratacoes/proposta")

PAUSA_ENTRE_PAGINAS = 0.3

MODALIDADES_VALIDAS = {
    1: "Leilão eletrônico",
    2: "Diálogo competitivo",
    3: "Concurso",
    4: "Concorrência eletrônica",
    5: "Concorrência presencial",
    6: "Pregão eletrônico",
    7: "Pregão presencial",
    8: "Dispensa de licitação",
    9: "Inexigibilidade",
    10: "Manifestação de interesse",
    11: "Pré-qualificação",
    12: "Credenciamento",
    13: "Leilão presencial",
}


class ErroConsultaPNCP(Exception):
    """Erro amigável durante a consulta ao PNCP."""


class ErroValidacaoPNCP(ErroConsultaPNCP):
    """Erro nos dados informados pelo usuário."""


class ErroComunicacaoPNCP(ErroConsultaPNCP):
    """Erro ao se comunicar com a API do PNCP."""


def somente_numeros(valor: str) -> str:
    return re.sub(r"\D", "", valor)


def normalizar_data(data: str) -> str:
    """
    Aceita:
    - 20260120
    - 2026-01-20
    - 20/01/2026

    Retorna:
    - 20260120
    """
    formatos = ("%Y%m%d", "%Y-%m-%d", "%d/%m/%Y")

    for formato in formatos:
        try:
            data_convertida = datetime.strptime(data.strip(), formato)
            return data_convertida.strftime("%Y%m%d")
        except (ValueError, AttributeError):
            continue

    raise ErroValidacaoPNCP(
        f"A data '{data}' é inválida. "
        "Use AAAAMMDD, AAAA-MM-DD ou DD/MM/AAAA."
    )


def validar_parametros(
    data_inicial: str,
    data_final: str,
    modalidade: int,
    uf: str | None = None,
    codigo_municipio_ibge: str | None = None,
    cnpj: str | None = None,
    tamanho_pagina: int = 50,
) -> dict[str, Any]:

    data_inicial_normalizada = normalizar_data(data_inicial)
    data_final_normalizada = normalizar_data(data_final)

    inicio = datetime.strptime(data_inicial_normalizada, "%Y%m%d")
    fim = datetime.strptime(data_final_normalizada, "%Y%m%d")

    if inicio > fim:
        raise ErroValidacaoPNCP(
            "A data inicial não pode ser posterior à data final."
        )

    # bool é subclasse de int em Python — isinstance(True, int) é True.
    # Descartamos bool explicitamente para não aceitar modalidade=True/False.
    if not isinstance(modalidade, int) or isinstance(modalidade, bool):
        raise ErroValidacaoPNCP(
            "A modalidade deve ser informada como número inteiro."
        )

    if modalidade not in MODALIDADES_VALIDAS:
        codigos = ", ".join(
            f"{codigo} - {nome}"
            for codigo, nome in MODALIDADES_VALIDAS.items()
        )
        raise ErroValidacaoPNCP(
            f"Modalidade {modalidade} inválida. "
            f"Utilize uma destas opções: {codigos}."
        )

    if uf is not None:
        uf = uf.strip().upper()

        if not re.fullmatch(r"[A-Z]{2}", uf):
            raise ErroValidacaoPNCP(
                "A UF deve possuir duas letras. Exemplo: CE."
            )

    if codigo_municipio_ibge is not None:
        codigo_municipio_ibge = somente_numeros(codigo_municipio_ibge)

        if len(codigo_municipio_ibge) != 7:
            raise ErroValidacaoPNCP(
                "O código IBGE do município deve possuir 7 números."
            )

    if cnpj is not None:
        cnpj = somente_numeros(cnpj)

        if len(cnpj) != 14:
            raise ErroValidacaoPNCP(
                "O CNPJ deve possuir 14 números."
            )

    if not isinstance(tamanho_pagina, int) or isinstance(tamanho_pagina, bool):
        raise ErroValidacaoPNCP(
            "O tamanho da página deve ser um número inteiro."
        )

    if not 1 <= tamanho_pagina <= 500:
        raise ErroValidacaoPNCP(
            "O tamanho da página deve estar entre 1 e 500."
        )

    parametros = {
        "dataInicial": data_inicial_normalizada,
        "dataFinal": data_final_normalizada,
        "codigoModalidadeContratacao": modalidade,
        "tamanhoPagina": tamanho_pagina,
    }

    if uf:
        parametros["uf"] = uf

    if codigo_municipio_ibge:
        parametros["codigoMunicipioIbge"] = codigo_municipio_ibge

    if cnpj:
        parametros["cnpj"] = cnpj

    return parametros


def criar_sessao() -> requests.Session:
    """
    Cria uma sessão que tenta novamente em caso de:
    - excesso de requisições;
    - erro interno;
    - indisponibilidade temporária;
    - timeout no servidor.
    """
    retry = Retry(
        total=4,
        connect=4,
        read=4,
        backoff_factor=1,
        status_forcelist=(429, 500, 502, 503, 504),
        allowed_methods=frozenset({"GET"}),
        respect_retry_after_header=True,
        raise_on_status=False,
    )

    adapter = HTTPAdapter(
        max_retries=retry,
        pool_connections=5,
        pool_maxsize=5,
    )

    sessao = requests.Session()
    sessao.mount("https://", adapter)
    sessao.headers.update(
        {
            "Accept": "application/json",
            "User-Agent": "mpe-mapping/1.0",
        }
    )

    return sessao


def registro_valido(registro: Any) -> bool:
    """
    Define o mínimo necessário para considerar uma contratação válida.
    """
    if not isinstance(registro, dict):
        return False

    numero_controle = registro.get("numeroControlePNCP")
    orgao = registro.get("orgaoEntidade")
    ano_compra = registro.get("anoCompra")
    sequencial_compra = registro.get("sequencialCompra")

    return (
        isinstance(numero_controle, str)
        and bool(numero_controle.strip())
        and isinstance(orgao, dict)
        and bool(orgao.get("cnpj"))
        and ano_compra is not None
        and sequencial_compra is not None
    )


def extrair_registros(resposta_json: Any) -> list[dict]:
    if not isinstance(resposta_json, dict):
        logger.error(
            "PNCP retornou formato inesperado (esperava dict, veio %r).",
            type(resposta_json),
        )
        raise ErroComunicacaoPNCP(
            "O PNCP retornou os dados em um formato inesperado."
        )

    registros = resposta_json.get("data", [])

    if registros is None:
        return []

    if not isinstance(registros, list):
        logger.error(
            "Campo 'data' do PNCP não é uma lista (veio %r).",
            type(registros),
        )
        raise ErroComunicacaoPNCP(
            "O campo 'data' retornado pelo PNCP não é uma lista."
        )

    registros_validos = [
        registro
        for registro in registros
        if registro_valido(registro)
    ]

    descartados = len(registros) - len(registros_validos)
    if descartados:
        logger.warning(
            "%d registro(s) descartado(s) por não atender ao schema mínimo.",
            descartados,
        )

    return registros_validos


def consultar_licitacoes_pncp(
    data_inicial: str,
    data_final: str,
    modalidade: int,
    uf: str | None = None,
    codigo_municipio_ibge: str | None = None,
    cnpj: str | None = None,
    tamanho_pagina: int = 50,
    limite_paginas: int | None = None,
) -> list[dict]:

    parametros = validar_parametros(
        data_inicial=data_inicial,
        data_final=data_final,
        modalidade=modalidade,
        uf=uf,
        codigo_municipio_ibge=codigo_municipio_ibge,
        cnpj=cnpj,
        tamanho_pagina=tamanho_pagina,
    )

    if limite_paginas is not None and limite_paginas < 1:
        raise ErroValidacaoPNCP(
            "O limite de páginas deve ser maior que zero."
        )

    sessao = criar_sessao()
    pagina = 1
    todos_registros: list[dict] = []
    numeros_controle_encontrados: set[str] = set()

    try:
        while True:
            parametros["pagina"] = pagina

            try:
                resposta = sessao.get(
                    URL_PNCP,
                    params=parametros,
                    timeout=(10, 40),
                )
            except requests.Timeout as erro:
                logger.error(
                    "Timeout ao consultar PNCP (página %d): %s", pagina, erro
                )
                raise ErroComunicacaoPNCP(
                    "O PNCP demorou demais para responder. "
                    "Tente novamente em alguns minutos."
                ) from erro
            except requests.ConnectionError as erro:
                logger.error(
                    "Falha de conexão com o PNCP (página %d): %s", pagina, erro
                )
                raise ErroComunicacaoPNCP(
                    "Não foi possível conectar ao PNCP. "
                    "Verifique sua internet ou tente novamente mais tarde."
                ) from erro
            except requests.RequestException as erro:
                logger.error(
                    "Erro inesperado ao enviar a requisição (página %d): %s",
                    pagina,
                    erro,
                )
                raise ErroComunicacaoPNCP(
                    "Ocorreu um erro ao enviar a consulta ao PNCP."
                ) from erro

            if resposta.status_code == 204:
                logger.info("PNCP retornou 204 (sem conteúdo) na página %d.", pagina)
                break

            if resposta.status_code == 400:
                logger.error(
                    "PNCP recusou os parâmetros (400) na página %d: %s",
                    pagina,
                    parametros,
                )
                raise ErroValidacaoPNCP(
                    "O PNCP recusou os parâmetros da pesquisa. "
                    "Confira as datas, a modalidade, a UF, o município e o CNPJ."
                )

            if resposta.status_code == 404:
                logger.error(
                    "Endereço de consulta do PNCP não encontrado (404)."
                )
                raise ErroComunicacaoPNCP(
                    "O endereço de consulta do PNCP não foi encontrado."
                )

            if resposta.status_code == 429:
                logger.warning(
                    "Rate limit do PNCP atingido (429) na página %d.", pagina
                )
                raise ErroComunicacaoPNCP(
                    "O PNCP recebeu muitas consultas em pouco tempo. "
                    "Aguarde alguns minutos e tente novamente."
                )

            if resposta.status_code in {500, 502, 503, 504}:
                logger.error(
                    "PNCP indisponível (HTTP %d) na página %d.",
                    resposta.status_code,
                    pagina,
                )
                raise ErroComunicacaoPNCP(
                    "O serviço do PNCP está temporariamente indisponível. "
                    "Tente novamente mais tarde."
                )

            if not resposta.ok:
                logger.error(
                    "HTTP %d inesperado do PNCP na página %d.",
                    resposta.status_code,
                    pagina,
                )
                raise ErroComunicacaoPNCP(
                    f"O PNCP não conseguiu processar a consulta. "
                    f"Código HTTP: {resposta.status_code}."
                )

            try:
                conteudo = resposta.json()
            except requests.JSONDecodeError as erro:
                logger.error(
                    "JSON inválido retornado pelo PNCP na página %d: %s",
                    pagina,
                    erro,
                )
                raise ErroComunicacaoPNCP(
                    "O PNCP respondeu, mas não retornou um JSON válido."
                ) from erro

            registros_validos = extrair_registros(conteudo)

            # Evita licitações duplicadas
            for registro in registros_validos:
                numero_controle = registro["numeroControlePNCP"]

                if numero_controle not in numeros_controle_encontrados:
                    numeros_controle_encontrados.add(numero_controle)
                    todos_registros.append(registro)

            logger.info(
                "Página %d processada: %d registro(s) válido(s) coletado(s) até agora.",
                pagina,
                len(todos_registros),
            )

            total_paginas = conteudo.get("totalPaginas")

            if isinstance(total_paginas, int):
                if pagina >= total_paginas:
                    break
            elif not conteudo.get("data"):
                break

            if limite_paginas is not None and pagina >= limite_paginas:
                logger.info("Limite de páginas (%d) atingido.", limite_paginas)
                break

            pagina += 1

            # Pequena pausa para não sobrecarregar a API
            time.sleep(PAUSA_ENTRE_PAGINAS)

    finally:
        sessao.close()

    return todos_registros


def validar_parametros_propostas(
    data_final: str,
    codigo_municipio_ibge: str,
    tamanho_pagina: int = 50,
) -> dict:

    data_final = normalizar_data(data_final)

    codigo_municipio_ibge = somente_numeros(
        str(codigo_municipio_ibge)
    )

    if len(codigo_municipio_ibge) != 7:
        raise ErroValidacaoPNCP(
            "O código IBGE deve possuir 7 números."
        )

    if (
        not isinstance(tamanho_pagina, int)
        or isinstance(tamanho_pagina, bool)
        or not 1 <= tamanho_pagina <= 500
    ):
        raise ErroValidacaoPNCP(
            "O tamanho da página deve estar entre 1 e 500."
        )

    return {
        "dataFinal": data_final,
        "codigoMunicipioIbge": codigo_municipio_ibge,
        "tamanhoPagina": tamanho_pagina,
    }


def consultar_licitacoes_abertas_pncp(
    codigo_municipio_ibge: str,
    data_final: str,
    tamanho_pagina: int = 50,
    limite_paginas: int | None = None,
) -> list[dict]:

    parametros = validar_parametros_propostas(
        data_final=data_final,
        codigo_municipio_ibge=codigo_municipio_ibge,
        tamanho_pagina=tamanho_pagina,
    )

    if (
        limite_paginas is not None
        and (
            not isinstance(limite_paginas, int)
            or isinstance(limite_paginas, bool)
            or limite_paginas < 1
        )
    ):
        raise ErroValidacaoPNCP(
            "O limite de páginas deve ser maior que zero."
        )

    sessao = criar_sessao()

    pagina = 1
    todas_licitacoes = []

    try:
        while True:

            parametros["pagina"] = pagina

            try:
                resposta = sessao.get(
                    URL_PNCP_PROPOSTAS,
                    params=parametros,
                    timeout=(10, 40),
                )

            except requests.Timeout as erro:
                raise ErroComunicacaoPNCP(
                    "O PNCP demorou demais para responder."
                ) from erro

            except requests.ConnectionError as erro:
                raise ErroComunicacaoPNCP(
                    "Não foi possível conectar ao PNCP."
                ) from erro

            except requests.RequestException as erro:
                raise ErroComunicacaoPNCP(
                    "Erro ao realizar a consulta ao PNCP."
                ) from erro

            if resposta.status_code == 204:
                logger.info(
                    "Nenhuma contratação encontrada na página %d.",
                    pagina,
                )
                break

            if resposta.status_code == 400:
                raise ErroValidacaoPNCP(
                    "O PNCP recusou os parâmetros da consulta."
                )

            if resposta.status_code == 429:
                raise ErroComunicacaoPNCP(
                    "Muitas requisições ao PNCP. Tente novamente depois."
                )

            if not resposta.ok:
                raise ErroComunicacaoPNCP(
                    f"Erro HTTP {resposta.status_code} "
                    "ao consultar o PNCP."
                )

            try:
                conteudo = resposta.json()

            except requests.JSONDecodeError as erro:
                raise ErroComunicacaoPNCP(
                    "O PNCP retornou um JSON inválido."
                ) from erro

            if not isinstance(conteudo, dict):
                raise ErroComunicacaoPNCP(
                    "O PNCP retornou um formato inesperado."
                )

            registros = conteudo.get("data")

            if registros is None:
                break

            if not isinstance(registros, list):
                raise ErroComunicacaoPNCP(
                    "O campo 'data' não retornou uma lista."
                )

            if not all(isinstance(item, dict) for item in registros):
                raise ErroComunicacaoPNCP(
                    "O PNCP retornou registros em formato inválido."
                )

            # Mantém os registros originais retornados pela API.
            todas_licitacoes.extend(registros)

            logger.info(
                "Página %d: %d licitação(ões) recebida(s). "
                "Total coletado: %d.",
                pagina,
                len(registros),
                len(todas_licitacoes),
            )

            total_paginas = conteudo.get("totalPaginas")

            if isinstance(total_paginas, int):
                if pagina >= total_paginas:
                    break

            elif len(registros) < tamanho_pagina:
                break

            if (
                limite_paginas is not None
                and pagina >= limite_paginas
            ):
                logger.info(
                    "Limite de %d página(s) atingido.",
                    limite_paginas,
                )
                break

            pagina += 1

            time.sleep(PAUSA_ENTRE_PAGINAS)

    finally:
        sessao.close()

    return todas_licitacoes
