"""Coleta documentos brutos da API SIM. Não aplica regras de análise."""
from concurrent.futures import CancelledError, FIRST_COMPLETED, ThreadPoolExecutor, wait
from collections import Counter
from contextlib import ExitStack
from datetime import datetime
import json
import random
from threading import Event, Lock, local
import time
from urllib.parse import urlencode
import requests

BASE_URL_TCE = 'https://api-dados-abertos.tce.ce.gov.br/sim'
TIMEOUT = 60
LIMITE = 1000
TENTATIVAS = 6


class _Conexoes:
    def __init__(self):
        self.local = local()
        self.lock = Lock()
        self.recursos = ExitStack()

    def __enter__(self):
        return self

    def __exit__(self, *erro):
        return self.recursos.__exit__(*erro)

    def sessao(self):
        if not hasattr(self.local, 'sessao'):
            with self.lock:
                self.local.sessao = self.recursos.enter_context(requests.Session())
        return self.local.sessao


def _validar(endpoint, params, dados):
    if not isinstance(dados, dict) or not isinstance(dados.get('elements'), list):
        raise ValueError(f'{endpoint}: resposta sem lista elements')
    for registro in dados['elements']:
        if not isinstance(registro, dict):
            raise ValueError(f'{endpoint}: registro inválido')
        for campo in ('codigo_municipio', 'exercicio_orcamento', 'data_referencia_doc',
                      'codigo_orgao', 'codigo_unidade_orcamentaria'):
            if campo in params and str(registro.get(campo, '')).strip() != str(params[campo]).strip():
                raise ValueError(f'{endpoint}: resposta fora do filtro {campo}')


def _requisitar(endpoint, params, consultas=None, parar=None, conexoes=None):
    url = f'{BASE_URL_TCE}/{endpoint}?{urlencode(sorted(params.items()))}'
    with ExitStack() as recursos:
        cliente = conexoes if conexoes is not None else recursos.enter_context(_Conexoes())
        sessao = cliente.sessao()
        for tentativa in range(1, TENTATIVAS + 1):
            if parar is not None and parar.is_set():
                raise CancelledError('Coleta interrompida; os dados não foram entregues à limpeza.')
            try:
                with sessao.get(url, timeout=TIMEOUT, headers={
                    'Accept': 'application/json', 'User-Agent': 'ingestao-mpe/2.0'
                }) as resposta:
                    resposta.raise_for_status()
                    dados = json.loads(resposta.content.decode('utf-8-sig'))
            except (requests.exceptions.RequestException, json.JSONDecodeError) as erro:
                if isinstance(erro, requests.exceptions.HTTPError) and erro.response is not None:
                    if erro.response.status_code not in (429, 500, 502, 503, 504):
                        raise
                if isinstance(erro, requests.exceptions.SSLError) and 'CERTIFICATE_VERIFY_FAILED' in str(erro):
                    raise
                contexto = (f'{endpoint} | referência {params.get("data_referencia_doc", "cadastro")}'
                            f' | órgão {params.get("codigo_orgao", "todos")}'
                            f' | unidade {params.get("codigo_unidade_orcamentaria", "todas")}')
                if tentativa == TENTATIVAS:
                    raise RuntimeError(
                        f'Coleta interrompida após {TENTATIVAS} tentativas: {contexto}. '
                        f'Último erro: {erro}. A coleta não foi concluída.'
                    ) from erro
                espera = min(2 ** tentativa, 30) + random.uniform(0, 1)
                if isinstance(erro, requests.exceptions.HTTPError) and erro.response is not None:
                    retry_after = erro.response.headers.get('Retry-After')
                    if retry_after and retry_after.isdigit():
                        espera = max(espera, int(retry_after))
                print(f'TCE: falha {tentativa}/{TENTATIVAS} | {contexto} | '
                      f'{erro} | nova tentativa em {espera:.1f}s', flush=True)
                if parar is None:
                    time.sleep(espera)
                elif parar.wait(espera):
                    raise CancelledError('Coleta interrompida durante espera de nova tentativa.')
                continue
            _validar(endpoint, params, dados)
            if consultas is not None:
                consultas.append({'url': url, 'recebido_em': datetime.now().astimezone().isoformat()})
            return dados['elements']


def _data(valor):
    texto = str(valor).strip()
    formato = '%Y-%m-%d' if '-' in texto else '%Y%m%d'
    return datetime.strptime(texto, formato).date()


def _referencias(inicio, fim):
    return [ano * 100 + mes for ano in range(inicio.year, fim.year + 1)
            for mes in range(1, 13) if inicio.year * 100 + inicio.month <= ano * 100 + mes <= fim.year * 100 + fim.month]


def _por_orgao(endpoint, referencia, orgao, unidades, parametros,
               consultas=None, parar=None, conexoes=None):
    params = {**parametros, 'data_referencia_doc': referencia, 'codigo_orgao': orgao}
    print(f'TCE: consultando {endpoint} | referência {referencia} | órgão {orgao}', flush=True)
    registros = _requisitar(endpoint, params, consultas, parar, conexoes)
    if len(registros) < LIMITE:
        return registros
    # A paginação geral omitiu documentos na validação. Reduzimos a consulta.
    codigos = sorted({str(u['codigo_unidade_orcamentaria']).strip() for u in unidades
                      if str(u['codigo_orgao']).strip() == orgao})
    if not codigos:
        raise RuntimeError(f'{endpoint}/{referencia}/{orgao}: limite atingido sem unidades cadastradas')
    partes = []
    for unidade in codigos:
        print(f'TCE: dividindo {endpoint} | referência {referencia} | '
              f'órgão {orgao} | unidade {unidade}', flush=True)
        pagina = _requisitar(endpoint, {**params, 'codigo_unidade_orcamentaria': unidade},
                             consultas, parar, conexoes)
        if len(pagina) >= LIMITE:
            raise RuntimeError(f'{endpoint}/{referencia}/{orgao}/{unidade}: limite atingido; coleta não comprovadamente completa')
        partes.extend(pagina)
    # Verificação técnica de cobertura; não modifica os documentos recebidos.
    if _assinaturas(registros) - _assinaturas(partes):
        raise RuntimeError(f'{endpoint}: divisão por unidade perdeu registros já recebidos')
    return partes


def _assinaturas(registros):
    return Counter(json.dumps(r, sort_keys=True, ensure_ascii=False) for r in registros)


def _por_mes(endpoint, referencia, codigos, unidades, parametros,
             consultas=None, parar=None, estrategia='adaptativa', validar=False, conexoes=None,
             excluidos=()):
    mensal = None
    atingiu_limite = False
    if estrategia == 'adaptativa':
        print(f'TCE: consultando {endpoint} | referência {referencia} | todos os órgãos', flush=True)
        mensal = _requisitar(endpoint, {**parametros, 'data_referencia_doc': referencia},
                              consultas, parar, conexoes)
        atingiu_limite = len(mensal) >= LIMITE
        mensal = [r for r in mensal if str(r.get('codigo_orgao', '')).strip() not in excluidos]
        desconhecidos = {str(r.get('codigo_orgao', '')).strip() for r in mensal} - set(codigos)
        if desconhecidos:
            raise RuntimeError(f'{endpoint}/{referencia}: órgãos fora do cadastro: {sorted(desconhecidos)}')
        if not atingiu_limite and not validar:
            return sorted(mensal, key=lambda r: str(r['codigo_orgao']).strip())
    por_orgao = []
    for orgao in codigos:
        por_orgao.extend(_por_orgao(endpoint, referencia, orgao, unidades,
                                     parametros, consultas, parar, conexoes))
    if mensal is None:
        return por_orgao
    if atingiu_limite:
        if _assinaturas(mensal) - _assinaturas(por_orgao):
            raise RuntimeError(f'{endpoint}/{referencia}: divisão por órgão perdeu ou alterou registros já recebidos')
        return por_orgao
    faltantes = _assinaturas(por_orgao) - _assinaturas(mensal)
    extras = _assinaturas(mensal) - _assinaturas(por_orgao)
    if faltantes or extras:
        raise RuntimeError(
            f'{endpoint}/{referencia}: estratégias divergentes; '
            f'{sum(faltantes.values())} registros ausentes/alterados e '
            f'{sum(extras.values())} extras/alterados na consulta mensal. '
            'A coleta não foi entregue. Execute com estrategia="por_orgao" '
            'diretamente em buscar_documentos_tce para investigar.'
        )
    return sorted(mensal, key=lambda r: str(r['codigo_orgao']).strip())


def buscar_documentos_tce(codigo_municipio, data_inicio, data_fim, *, ano_orcamento=None,
                         workers=1, estrategia='adaptativa', validar_adaptativa=False):
    """Coleta em memória, com sessão isolada por trabalhador e fechamento ao final."""
    with _Conexoes() as conexoes:
        return _coletar_documentos_tce(
            codigo_municipio, data_inicio, data_fim, ano_orcamento=ano_orcamento,
            workers=workers, estrategia=estrategia, validar_adaptativa=validar_adaptativa,
            conexoes=conexoes,
        )


def _coletar_documentos_tce(codigo_municipio, data_inicio, data_fim, *, ano_orcamento=None,
                          workers=1, estrategia='adaptativa', validar_adaptativa=False,
                          conexoes=None):
    """Retorna empenhos, pagamentos, estornos, órgãos e unidades sem cálculos.

    data_inicio/data_fim selecionam MESES DE REFERÊNCIA da documentação, não
    filtram dias de pagamento ou de emissão. A API não oferece esses filtros
    diários nestas rotas. O recorte diário, se necessário, cabe à limpeza.

    ano_orcamento é o exercício (ex.: 2025); pode ter pagamentos em 2026.
    Se omitido, utiliza o ano de data_inicio. Não coleta vários orçamentos
    implicitamente. Para outro orçamento, faça outra chamada explícita.

    Para relacionar os pagamentos na limpeza, os empenhos são coletados desde
    janeiro do ano do orçamento até o mês de referência final, inclusive os
    meses anteriores a data_inicio. A Câmara é excluída pelo tipo de unidade
    do cadastro de órgãos. Não soma, agrupa ou desconta valores.

    O resultado permanece em memória. Não grava arquivos nem acessa banco.
    estrategia='por_orgao' executa a coleta anterior. validar_adaptativa=True
    compara também os meses abaixo do limite com a coleta por órgão; custa
    mais consultas e interrompe em caso de diferença de conteúdo/quantidade.
    """
    municipio = str(codigo_municipio).strip().zfill(3)
    inicio, fim = _data(data_inicio), _data(data_fim)
    ano = inicio.year if ano_orcamento is None else ano_orcamento
    if not municipio.isascii() or not municipio.isdigit() or len(municipio) != 3:
        raise ValueError('Código TCE do município deve conter três dígitos')
    if isinstance(ano, bool) or not isinstance(ano, int) or not 2007 <= ano <= fim.year:
        raise ValueError('ano_orcamento deve ser um ano inteiro, de 2007 até o ano final')
    if inicio > fim or inicio.year < ano:
        raise ValueError('Período inválido ou anterior ao orçamento solicitado')
    if isinstance(workers, bool) or not isinstance(workers, int) or not 1 <= workers <= 24:
        raise ValueError('workers deve ser um inteiro de 1 a 24')
    if estrategia not in ('adaptativa', 'por_orgao'):
        raise ValueError('estrategia deve ser adaptativa ou por_orgao')
    if not isinstance(validar_adaptativa, bool) or (validar_adaptativa and estrategia != 'adaptativa'):
        raise ValueError('validar_adaptativa exige booleano e estrategia adaptativa')
    parametros = {'codigo_municipio': municipio, 'exercicio_orcamento': ano * 100,
                  '$format': 'json', '$count': LIMITE, '$start_index': 0}
    consultas = None
    orgaos = _requisitar('orgaos', parametros, consultas, conexoes=conexoes)
    unidades = _requisitar('unidades_orcamentarias', parametros, consultas, conexoes=conexoes)
    if not orgaos or len(orgaos) >= LIMITE or len(unidades) >= LIMITE:
        raise RuntimeError('Cadastro de órgãos/unidades ausente ou possivelmente incompleto')
    excluidos = sorted({str(o['codigo_orgao']).strip() for o in orgaos
                        if str(o.get('codigo_tipo_unidade', '')).strip().zfill(2) == '02'})
    if not excluidos:
        raise RuntimeError('Câmara não identificada no cadastro de órgãos pelo codigo_tipo_unidade=02')
    if any(str(o['codigo_orgao']).strip() in excluidos and
           str(o.get('codigo_tipo_unidade', '')).strip().zfill(2) != '02' for o in orgaos):
        raise RuntimeError('Cadastro de órgãos com classificação conflitante para a Câmara')
    orgaos = [o for o in orgaos if str(o['codigo_orgao']).strip() not in excluidos]
    unidades = [u for u in unidades if str(u['codigo_orgao']).strip() not in excluidos]
    codigos = sorted({str(o['codigo_orgao']).strip() for o in orgaos})
    if any(not c for c in codigos):
        raise ValueError('Cadastro com código de órgão vazio')
    refs_documentos = _referencias(inicio, fim)
    refs_empenhos = _referencias(_data(f'{ano}-01-01'), fim)
    resultado = {'empenhos': [], 'pagamentos': [], 'estornos': [],
                 'orgaos': orgaos, 'unidades_orcamentarias': unidades}
    rotas = {'empenhos': 'notas_empenhos', 'pagamentos': 'notas_pagamentos', 'estornos': 'estornos_pagamentos'}
    tarefas = [(chave, rota, ref) for chave, rota in rotas.items()
               for ref in (refs_empenhos if chave == 'empenhos' else refs_documentos)]
    # Resultados voltam à ordem de referência/órgão, mesmo com consultas paralelas.
    recebidos = {}
    parar = Event()
    tarefas_pendentes = iter(enumerate(tarefas))
    with ThreadPoolExecutor(max_workers=workers) as pool:
        futuros = {}
        def agendar():
            tarefa = next(tarefas_pendentes, None)
            if tarefa is None:
                return False
            i, (chave, rota, ref) = tarefa
            futuro = pool.submit(_por_mes, rota, ref, codigos, unidades, parametros,
                                  consultas, parar, estrategia, validar_adaptativa, conexoes, excluidos)
            futuros[futuro] = (i, chave, rota, ref)
            return True
        try:
            for _ in range(workers):
                if not agendar():
                    break
            while futuros:
                concluidos, _ = wait(futuros, return_when=FIRST_COMPLETED)
                for futuro in concluidos:
                    i, chave, rota, ref = futuros.pop(futuro)
                    recebidos[i] = (chave, futuro.result())
                    print(f'TCE: {rota} | referência {ref} | '
                          f'{len(recebidos[i][1])} registros | {estrategia}', flush=True)
                for _ in concluidos:
                    agendar()
        except BaseException:
            parar.set()
            for futuro in futuros:
                futuro.cancel()
            raise
    for i in sorted(recebidos):
        chave, registros = recebidos[i]
        resultado[chave].extend(registros)
    return resultado