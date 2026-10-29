import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { Logger } from '@nestjs/common';

import {
  LICITACAO_COM_PRAZO,
  LICITACAO_MUNICIPAL_COM_PRAZO,
  LICITACAO_SEM_PRAZO,
} from '../../testing/fixtures/pncp-licitacoes.fixture';
import {
  HttpClient,
  HttpClientConnectionError,
  HttpClientError,
  HttpClientInvalidResponseError,
  HttpClientTimeoutError,
} from './http-client';
import {
  MAX_PAGINAS,
  NUMEROS_POR_CONSULTA,
  PncpLicitacoesProvider,
  ROTA_LICITACOES_PNCP,
  TAMANHO_PAGINA,
} from './pncp-licitacoes.provider';

describe('PncpLicitacoesProvider', () => {
  const BASE = 'http://dados.local:8000';
  const AMONTADA = '2300754';
  const DESDE = new Date('2026-09-01T00:00:00.000Z');
  const P = ROTA_LICITACOES_PNCP.parametros;

  afterEach(() => {
    jest.restoreAllMocks();
  });

  function criarCenario(baseUrl = BASE) {
    const get = jest.fn() as jest.MockedFunction<HttpClient['get']>;
    const warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);

    return {
      get,
      warn,
      provider: new PncpLicitacoesProvider({ get }, baseUrl),
    };
  }

  const resposta = (
    licitacoes: unknown[],
    extra: Record<string, unknown> = {},
  ) =>
    ({
      data: {
        total: licitacoes.length,
        pagina: 1,
        tamanho: TAMANHO_PAGINA,
        licitacoes,
        ...extra,
      },
    }) as never;

  /** Item publicado em outubro de 2026, do município informado. */
  const item = (
    numero: string,
    extra: Record<string, unknown> = {},
  ): Record<string, unknown> => ({
    ...LICITACAO_COM_PRAZO,
    numero_controle_pncp: numero,
    data_publicacao: '2026-10-10T09:00:00.000',
    ...extra,
  });

  const urlDaChamada = (
    get: jest.MockedFunction<HttpClient['get']>,
    indice: number,
  ) => new URL(get.mock.calls[indice][0]);

  describe('listarPublicadasDesde', () => {
    it('deve converter uma licitação com prazo para o formato interno', async () => {
      const { provider, get } = criarCenario();
      get.mockResolvedValueOnce(resposta([LICITACAO_COM_PRAZO]));

      const [licitacao] = await provider.listarPublicadasDesde({
        codigoIbge: AMONTADA,
        desde: DESDE,
      });

      expect(licitacao).toEqual({
        numeroControlePncp: '07954480000179-1-025006/2026',
        objeto:
          'AQUISIÇÃO DE MATERIAL DE CAMA, MESA E BANHO EM PROL DA EEEP LUIZ GONZAGA FONSECA MOTA',
        orgaoNome: 'ESTADO DO CEARA',
        municipioNome: 'Amontada',
        uf: 'CE',
        codigoIbge: AMONTADA,
        modalidadeNome: 'Dispensa',
        valorEstimado: 1580,
        valorHomologado: 1300,
        // As datas do PNCP vêm sem fuso e são lidas como horário de Fortaleza.
        dataPublicacao: new Date('2026-09-28T11:52:00.000Z'),
        dataEncerramentoProposta: new Date('2026-10-01T17:54:02.000Z'),
        linkProcesso: null,
      });
    });

    it('deve manter o prazo nulo quando a rota não informa', async () => {
      const { provider, get } = criarCenario();
      get.mockResolvedValueOnce(resposta([LICITACAO_SEM_PRAZO]));

      const [licitacao] = await provider.listarPublicadasDesde({
        codigoIbge: AMONTADA,
        desde: DESDE,
      });

      expect(licitacao.dataEncerramentoProposta).toBeNull();
      expect(licitacao.valorHomologado).toBeNull();
      expect(licitacao.numeroControlePncp).toBe('43008975000179-1-000015/2026');
    });

    it('deve converter os itens reais da amostra', async () => {
      const { provider, get } = criarCenario();
      get.mockResolvedValueOnce(
        resposta([
          LICITACAO_COM_PRAZO,
          LICITACAO_SEM_PRAZO,
          LICITACAO_MUNICIPAL_COM_PRAZO,
        ]),
      );

      const licitacoes = await provider.listarPublicadasDesde({
        codigoIbge: AMONTADA,
        desde: DESDE,
      });

      expect(licitacoes).toHaveLength(3);
    });

    it('deve pedir à rota o município, o corte e a página', async () => {
      const { provider, get } = criarCenario(`${BASE}/`);
      get.mockResolvedValueOnce(resposta([]));

      await provider.listarPublicadasDesde({
        codigoIbge: AMONTADA,
        desde: DESDE,
      });

      const url = urlDaChamada(get, 0);

      expect(`${url.origin}${url.pathname}`).toBe(`${BASE}/pncp/licitacoes`);
      expect(url.searchParams.get(P.codigoIbge)).toBe(AMONTADA);
      expect(url.searchParams.get(P.publicadoDesde)).toBe(
        '2026-09-01T00:00:00.000Z',
      );
      expect(url.searchParams.get(P.pagina)).toBe('1');
      expect(url.searchParams.get(P.tamanho)).toBe(String(TAMANHO_PAGINA));
    });

    it('deve percorrer as páginas até o total informado pela rota', async () => {
      const { provider, get } = criarCenario();
      const pagina = (inicio: number, quantidade: number) =>
        resposta(
          Array.from({ length: quantidade }, (_, i) => item(`N-${inicio + i}`)),
          { total: 45 },
        );

      get
        .mockResolvedValueOnce(pagina(0, 20))
        .mockResolvedValueOnce(pagina(20, 20))
        .mockResolvedValueOnce(pagina(40, 5));

      const licitacoes = await provider.listarPublicadasDesde({
        codigoIbge: AMONTADA,
        desde: DESDE,
      });

      expect(licitacoes).toHaveLength(45);
      expect(get).toHaveBeenCalledTimes(3);
      expect(
        [0, 1, 2].map((i) => urlDaChamada(get, i).searchParams.get(P.pagina)),
      ).toEqual(['1', '2', '3']);
    });

    it('deve parar na página curta quando a rota não informa o total', async () => {
      const { provider, get } = criarCenario();
      get.mockResolvedValueOnce(
        resposta([item('A'), item('B')], { total: undefined }),
      );

      const licitacoes = await provider.listarPublicadasDesde({
        codigoIbge: AMONTADA,
        desde: DESDE,
      });

      expect(licitacoes).toHaveLength(2);
      expect(get).toHaveBeenCalledTimes(1);
    });

    it('deve parar ao chegar em itens mais antigos que o corte', async () => {
      const { provider, get } = criarCenario();
      get.mockResolvedValueOnce(
        resposta(
          [
            item('nova'),
            item('velha', { data_publicacao: '2026-08-01T09:00:00.000' }),
          ],
          { total: 100 },
        ),
      );

      const licitacoes = await provider.listarPublicadasDesde({
        codigoIbge: AMONTADA,
        desde: DESDE,
      });

      expect(licitacoes.map((l) => l.numeroControlePncp)).toEqual(['nova']);
      expect(get).toHaveBeenCalledTimes(1);
    });

    it(`deve parar em ${MAX_PAGINAS} páginas e avisar que a lista pode estar incompleta`, async () => {
      const { provider, get, warn } = criarCenario();
      let chamada = 0;

      get.mockImplementation(() => {
        const base = chamada * TAMANHO_PAGINA;
        chamada += 1;

        return Promise.resolve(
          resposta(
            Array.from({ length: TAMANHO_PAGINA }, (_, i) =>
              item(`N-${base + i}`),
            ),
            { total: 100_000 },
          ),
        );
      });

      const licitacoes = await provider.listarPublicadasDesde({
        codigoIbge: AMONTADA,
        desde: DESDE,
      });

      expect(get).toHaveBeenCalledTimes(MAX_PAGINAS);
      expect(licitacoes).toHaveLength(MAX_PAGINAS * TAMANHO_PAGINA);
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining('Limite de 20 páginas'),
      );
    });

    it('deve ignorar itens de outro município mesmo que a rota os devolva', async () => {
      const { provider, get } = criarCenario();
      get.mockResolvedValueOnce(
        resposta([item('daqui'), item('de-fora', { codigo_ibge: '2304400' })]),
      );

      const licitacoes = await provider.listarPublicadasDesde({
        codigoIbge: AMONTADA,
        desde: DESDE,
      });

      expect(licitacoes.map((l) => l.numeroControlePncp)).toEqual(['daqui']);
    });

    it('deve juntar as páginas sem repetir a mesma licitação', async () => {
      const { provider, get } = criarCenario();
      const pagina = (numeros: string[]) =>
        resposta(
          numeros.map((n) => item(n)),
          { total: 40, tamanho: 2 },
        );

      get
        .mockResolvedValueOnce(pagina(['A', 'B']))
        .mockResolvedValueOnce(pagina(['B', 'C']))
        .mockResolvedValue(resposta([], { total: 40, tamanho: 2 }));

      const licitacoes = await provider.listarPublicadasDesde({
        codigoIbge: AMONTADA,
        desde: DESDE,
      });

      expect(licitacoes.map((l) => l.numeroControlePncp)).toEqual([
        'A',
        'B',
        'C',
      ]);
    });

    it('deve descartar e registrar itens com dados inválidos, sem perder os válidos', async () => {
      const { provider, get, warn } = criarCenario();
      get.mockResolvedValueOnce(
        resposta([
          item('valido'),
          item('', { numero_controle_pncp: '   ' }),
          item('ibge-curto', { codigo_ibge: '123' }),
          item('data-ruim', { data_publicacao: 'ontem' }),
          item('prazo-ilegivel', { data_encerramento_proposta: 'amanhã' }),
          42,
        ]),
      );

      const licitacoes = await provider.listarPublicadasDesde({
        codigoIbge: AMONTADA,
        desde: DESDE,
      });

      expect(licitacoes.map((l) => l.numeroControlePncp)).toEqual(['valido']);
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining('5 licitação(ões)'),
      );
    });

    it('deve aceitar o código IBGE como número e valores numéricos inválidos viram null', async () => {
      const { provider, get } = criarCenario();
      get.mockResolvedValueOnce(
        resposta([
          item('A', {
            codigo_ibge: 2300754,
            valor_estimado: 'caro',
            valor_homologado: Number.NaN,
          }),
        ]),
      );

      const [licitacao] = await provider.listarPublicadasDesde({
        codigoIbge: AMONTADA,
        desde: DESDE,
      });

      expect(licitacao.codigoIbge).toBe(AMONTADA);
      expect(licitacao.valorEstimado).toBeNull();
      expect(licitacao.valorHomologado).toBeNull();
    });

    it.each([
      ['sem a lista de licitações', { total: 0 }],
      ['com a lista no formato errado', { licitacoes: 'nenhuma' }],
      ['vazia', null],
      ['um array', []],
    ])('deve rejeitar uma resposta %s', async (_nome, corpo) => {
      const { provider, get } = criarCenario();
      get.mockResolvedValueOnce({ data: corpo });

      await expect(
        provider.listarPublicadasDesde({ codigoIbge: AMONTADA, desde: DESDE }),
      ).rejects.toBeInstanceOf(HttpClientInvalidResponseError);
    });

    it.each([
      ['timeout', new HttpClientTimeoutError()],
      ['conexão', new HttpClientConnectionError()],
      ['HTTP 502', new HttpClientError(502)],
    ])('deve propagar o erro de %s para quem chamou', async (_nome, erro) => {
      const { provider, get } = criarCenario();
      get.mockRejectedValueOnce(erro);

      await expect(
        provider.listarPublicadasDesde({ codigoIbge: AMONTADA, desde: DESDE }),
      ).rejects.toBe(erro);
    });
  });

  describe('buscarPorNumeros', () => {
    /** Responde com os itens cujos números foram pedidos na URL. */
    function responderComOsPedidos(
      get: jest.MockedFunction<HttpClient['get']>,
    ) {
      get.mockImplementation((url: string) => {
        const pedidos = new URL(url).searchParams.getAll(P.numeroControle);

        return Promise.resolve(resposta(pedidos.map((n) => item(n))));
      });
    }

    it('deve pedir os números e devolver as licitações encontradas', async () => {
      const { provider, get } = criarCenario();
      responderComOsPedidos(get);

      const licitacoes = await provider.buscarPorNumeros([
        '07954480000179-1-025006/2026',
        '43008975000179-1-000015/2026',
      ]);

      expect(licitacoes.map((l) => l.numeroControlePncp)).toEqual([
        '07954480000179-1-025006/2026',
        '43008975000179-1-000015/2026',
      ]);

      // A barra do número de controle precisa sobreviver à URL.
      expect(
        urlDaChamada(get, 0).searchParams.getAll(P.numeroControle),
      ).toEqual([
        '07954480000179-1-025006/2026',
        '43008975000179-1-000015/2026',
      ]);
    });

    it(`deve dividir em consultas de ${NUMEROS_POR_CONSULTA} números`, async () => {
      const { provider, get } = criarCenario();
      responderComOsPedidos(get);

      const numeros = Array.from(
        { length: NUMEROS_POR_CONSULTA + 5 },
        (_, i) => `N-${i}`,
      );

      const licitacoes = await provider.buscarPorNumeros(numeros);

      expect(get).toHaveBeenCalledTimes(2);
      expect(
        urlDaChamada(get, 0).searchParams.getAll(P.numeroControle),
      ).toHaveLength(NUMEROS_POR_CONSULTA);
      expect(
        urlDaChamada(get, 1).searchParams.getAll(P.numeroControle),
      ).toHaveLength(5);
      expect(licitacoes).toHaveLength(NUMEROS_POR_CONSULTA + 5);
    });

    it('deve pedir cada número uma única vez', async () => {
      const { provider, get } = criarCenario();
      responderComOsPedidos(get);

      await provider.buscarPorNumeros(['A', 'A', 'B']);

      expect(
        urlDaChamada(get, 0).searchParams.getAll(P.numeroControle),
      ).toEqual(['A', 'B']);
    });

    it('não deve chamar a rota sem números', async () => {
      const { provider, get } = criarCenario();

      await expect(provider.buscarPorNumeros([])).resolves.toEqual([]);

      expect(get).not.toHaveBeenCalled();
    });

    it('deve devolver só o que foi pedido e avisar quando a rota ignora o filtro', async () => {
      const { provider, get, warn } = criarCenario();
      get.mockResolvedValueOnce(resposta([item('A'), item('outra')]));

      const licitacoes = await provider.buscarPorNumeros(['A']);

      expect(licitacoes.map((l) => l.numeroControlePncp)).toEqual(['A']);
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining('ignorando o filtro'),
      );
    });

    it('não deve incluir o que a rota não encontrou', async () => {
      const { provider, get } = criarCenario();
      get.mockResolvedValueOnce(resposta([item('A')]));

      const licitacoes = await provider.buscarPorNumeros(['A', 'inexistente']);

      expect(licitacoes.map((l) => l.numeroControlePncp)).toEqual(['A']);
    });

    it('deve propagar os erros do cliente HTTP', async () => {
      const { provider, get } = criarCenario();
      const erro = new HttpClientTimeoutError();
      get.mockRejectedValueOnce(erro);

      await expect(provider.buscarPorNumeros(['A'])).rejects.toBe(erro);
    });
  });
});
