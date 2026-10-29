from app.ingestion.tce import buscar_documentos_tce
from app.ingestion.opencnpj import BASE_URL_OPENCNPJ, buscar_empresa_opencnpj, normalizar_cnpj
from app.ingestion.cnpj_local import buscar_empresas_locais
from datetime import datetime
from concurrent.futures import CancelledError, ThreadPoolExecutor, as_completed
from threading import Event
from requests import Session


def _chave_empenho(registro, estorno=False):
    campos = ('codigo_municipio', 'exercicio_orcamento', 'codigo_orgao',
              'codigo_unidade_orcamentaria', 'data_emissao_empenho',
              'numero_nota_empenho' if estorno else 'numero_empenho')
    valores = [str(registro.get(campo) if registro.get(campo) is not None else '').strip()
               for campo in campos]
    if any(not valor for valor in valores):
        raise ValueError('Documento sem a chave completa do empenho; não é possível identificar o credor')
    valores[4] = datetime.fromisoformat(valores[4]).date().isoformat()
    return tuple(valores)


def _elementos(valores):
    if valores is None:
        return None
    if isinstance(valores, (str, bytes)):
        raise ValueError('elementos_despesa deve ser uma lista de códigos, por exemplo ["30", "39"]')
    resultado = set()
    for valor in valores:
        texto = str(valor).strip()
        if isinstance(valor, bool) or not texto.isascii() or not texto.isdigit() or not 1 <= len(texto) <= 2:
            raise ValueError(f'Elemento inválido: {valor!r}; informe o código de dois dígitos')
        resultado.add(texto.zfill(2))
    if not resultado:
        raise ValueError('elementos_despesa não pode ser uma lista vazia; use None para todos')
    return sorted(resultado)


def _filtrar_cnpj(dados, elementos=None):
    """Restringe os documentos por credor e pelos elementos solicitados."""
    originais = dados['empenhos']
    escopo_por_chave = {}
    identidade_por_chave = {}
    empenhos = []
    for empenho in originais:
        tipo = str(empenho.get('codigo_tipo_negociante', '')).strip()
        cnpj = normalizar_cnpj(empenho.get('numero_documento_negociante'))
        incluir = tipo == '1' and len(cnpj) == 14 and cnpj.isascii() and cnpj.isdigit()
        natureza = str(empenho.get('codigo_elemento_despesa', '')).strip()
        if elementos is not None and incluir:
            if len(natureza) != 8 or not natureza.isascii() or not natureza.isdigit():
                raise ValueError(f'Natureza de despesa inválida para selecionar elemento: {natureza!r}')
            incluir = natureza[4:6] in elementos
        chave = _chave_empenho(empenho)
        identidade = (tipo, cnpj, natureza)
        if chave in identidade_por_chave and identidade_por_chave[chave] != identidade:
            raise ValueError(f'Chave com credor ou natureza conflitante: {chave}')
        identidade_por_chave[chave] = identidade
        escopo_por_chave[chave] = incluir
        if incluir:
            empenhos.append(empenho)

    def relacionados(registros, estorno=False):
        resultado = []
        for registro in registros:
            chave = _chave_empenho(registro, estorno=estorno)
            if chave not in escopo_por_chave:
                raise ValueError(f'Documento sem empenho correspondente; recorte de CNPJ indefinido: {chave}')
            if escopo_por_chave[chave]:
                resultado.append(registro)
        return resultado

    pagamentos = relacionados(dados['pagamentos'])
    estornos = relacionados(dados['estornos'], estorno=True)
    dados['empenhos'] = empenhos
    dados['pagamentos'] = pagamentos
    dados['estornos'] = estornos
    return dados


def _buscar_empresas(cnpjs, workers):
    """Cadastro de cada CNPJ: primeiro na base local da Receita, o resto no OpenCNPJ."""
    locais = buscar_empresas_locais(cnpjs)
    agora = datetime.now().astimezone().isoformat()
    resultados = {cnpj: ({'cnpj': cnpj, 'status': 'sucesso', 'dados': dados, 'erro': None,
                          'fonte': f"rfb_local:{dados['referencia_base_cadastral']}"}, agora)
                  for cnpj, dados in locais.items()}
    if locais:
        print(f'Base local do CNPJ: {len(locais)} de {len(cnpjs)} credores', flush=True)
    cnpjs = [cnpj for cnpj in cnpjs if cnpj not in locais]
    if not cnpjs:
        return resultados
    quantidade = min(workers, len(cnpjs))
    parar = Event()

    def consultar_lote(lote):
        resultados = {}
        with Session() as sessao:
            for cnpj in lote:
                if parar.is_set():
                    raise CancelledError('Consultas cadastrais interrompidas')
                print(f'Consultando cadastro do credor: {cnpj}', flush=True)
                consulta = buscar_empresa_opencnpj(cnpj, detalhar=True, sessao=sessao)
                resultados[cnpj] = (consulta, datetime.now().astimezone().isoformat())
        return resultados

    with ThreadPoolExecutor(max_workers=quantidade) as pool:
        futuros = [pool.submit(consultar_lote, cnpjs[i::quantidade]) for i in range(quantidade)]
        try:
            for futuro in as_completed(futuros):
                resultados.update(futuro.result())
        except BaseException:
            parar.set()
            for futuro in futuros:
                futuro.cancel()
            raise
    return resultados


def buscar_dados(codigo_municipio, data_inicio, data_fim, *, ano_orcamento=None,
                 workers=1, workers_cnpj=2, elementos_despesa=None):
    """Entrega documentos e cadastros de credores CNPJ, em memória, para a limpeza.

    O período seleciona meses de referência documental. Informe explicitamente
    ano_orcamento para consultar pagamentos posteriores de um orçamento antigo.
    Os credores vêm dos empenhos; não são apresentados como vencedores de itens.
    """
    if isinstance(workers_cnpj, bool) or not isinstance(workers_cnpj, int) or not 1 <= workers_cnpj <= 4:
        raise ValueError('workers_cnpj deve ser um inteiro de 1 a 4')
    elementos = _elementos(elementos_despesa)
    dados = buscar_documentos_tce(codigo_municipio, data_inicio, data_fim,
                                  ano_orcamento=ano_orcamento, workers=workers)
    dados = _filtrar_cnpj(dados, elementos)
    empresas_por_cnpj = {}
    pendencias = []
    indices_por_cnpj = {}
    for indice, empenho in enumerate(dados['empenhos']):
        cnpj = normalizar_cnpj(empenho.get('numero_documento_negociante'))
        indices_por_cnpj.setdefault(cnpj, []).append(indice)
    consultas = _buscar_empresas(list(indices_por_cnpj), workers_cnpj)
    for cnpj, indices in indices_por_cnpj.items():
        consulta, consultado_em = consultas[cnpj]
        empresa = dict(consulta['dados'] or {})
        empresa.update(cnpj=cnpj, status_consulta=consulta['status'],
                       erro_consulta=consulta['erro'], indices_empenhos=indices,
                       fonte_cadastral=consulta.get('fonte', BASE_URL_OPENCNPJ), consultado_em=consultado_em)
        empresa.setdefault('referencia_base_cadastral', None)
        empresa.setdefault('porte_empresa', None)
        empresas_por_cnpj[cnpj] = empresa
    for empresa in empresas_por_cnpj.values():
        if empresa['status_consulta'] != 'sucesso':
            pendencias.append({'cnpj': empresa['cnpj'],
                               'indices_empenhos': list(empresa['indices_empenhos']),
                               'motivo': 'consulta_cadastral_sem_sucesso',
                               'status_consulta': empresa['status_consulta'],
                               'erro_consulta': empresa['erro_consulta']})
    dados['empresas'] = list(empresas_por_cnpj.values())
    dados['pendencias'] = pendencias
    return dados