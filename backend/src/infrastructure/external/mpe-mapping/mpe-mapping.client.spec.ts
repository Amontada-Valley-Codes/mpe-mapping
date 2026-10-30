import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from '@jest/globals';

import { MpeMappingClient } from './mpe-mapping.client';

describe('MpeMappingClient', () => {
  const originalUrl =
    process.env.MPE_MAPPING_API_URL;

  const originalTimeout =
    process.env.MPE_MAPPING_API_TIMEOUT_MS;

  beforeEach(() => {
    process.env.MPE_MAPPING_API_URL =
      'https://api-teste.local';

    process.env.MPE_MAPPING_API_TIMEOUT_MS =
      '15000';
  });

  afterEach(() => {
    process.env.MPE_MAPPING_API_URL =
      originalUrl;

    process.env.MPE_MAPPING_API_TIMEOUT_MS =
      originalTimeout;

    jest.restoreAllMocks();
  });

  it('deve consultar a análise', async () => {
    const fetchMock = jest
      .spyOn(global, 'fetch')
      .mockResolvedValue(
        new Response(
          JSON.stringify({
            porte: [],
            origem: [],
          }),
          {
            status: 200,
            headers: {
              'Content-Type':
                'application/json',
            },
          },
        ),
      );

    const client =
      new MpeMappingClient();

    const result =
      await client.getAnalise({
        municipio_codigo: '057',
        ano_inicio: 2025,
        ano_fim: 2025,
      });

    expect(result).toBeDefined();

    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url] =
      fetchMock.mock.calls[0];

    expect(
      String(url),
    ).toContain('/analise');

    expect(
      String(url),
    ).toContain(
      'municipio_codigo=057',
    );

    expect(
      String(url),
    ).toContain(
      'ano_inicio=2025',
    );

    expect(
      String(url),
    ).toContain(
      'ano_fim=2025',
    );
  });

  it('deve consultar os municípios', async () => {
    const fetchMock = jest
      .spyOn(global, 'fetch')
      .mockResolvedValue(
        new Response(
          JSON.stringify({
            name: 'dv_municipios',

            elements: [
              {
                codigo_municipio:
                  '057',

                nome_municipio:
                  'FORTALEZA',

                codigo_municipio_ibge:
                  '2304400',

                codigo_municipio_geonames:
                  '3399415',
              },
            ],

            links: [],
          }),
          {
            status: 200,

            headers: {
              'Content-Type':
                'application/json',
            },
          },
        ),
      );

    const client =
      new MpeMappingClient();

    const result =
      await client.getMunicipios();

    expect(
      result.name,
    ).toBe('dv_municipios');

    expect(
      result.elements,
    ).toHaveLength(1);

    expect(
      fetchMock,
    ).toHaveBeenCalledTimes(1);

    const [url] =
      fetchMock.mock.calls[0];

    expect(
      String(url),
    ).toContain('/municipios');
  });

  describe('cache, pedidos repetidos e limite de consultas', () => {
    const json = (body: unknown) =>
      new Response(JSON.stringify(body), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });

    afterEach(() => {
      delete process.env.MPE_MAPPING_CACHE_TTL_MS;
      delete process.env.MPE_MAPPING_MAX_CONCURRENCY;
    });

    it('não consulta de novo o mesmo pedido dentro do prazo do cache', async () => {
      const fetchMock = jest
        .spyOn(global, 'fetch')
        .mockImplementation(() =>
          Promise.resolve(json({ total: 1 })),
        );

      const client = new MpeMappingClient();
      const query = { municipio_codigo: '057', ano_inicio: 2025, ano_fim: 2025 };

      const first = await client.getAnaliseAnual(query);
      const second = await client.getAnaliseAnual(query);

      expect(second).toEqual(first);
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it('trata a mesma consulta com filtros em outra ordem como igual', async () => {
      const fetchMock = jest
        .spyOn(global, 'fetch')
        .mockImplementation(() =>
          Promise.resolve(json({ total: 1 })),
        );

      const client = new MpeMappingClient();

      await client.getAnaliseAnual({ ano_inicio: 2025, municipio_codigo: '057' });
      await client.getAnaliseAnual({ municipio_codigo: '057', ano_inicio: 2025 });

      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it('consulta de novo quando o cache está desligado', async () => {
      process.env.MPE_MAPPING_CACHE_TTL_MS = '0';

      const fetchMock = jest
        .spyOn(global, 'fetch')
        .mockImplementation(() =>
          Promise.resolve(json({ total: 1 })),
        );

      const client = new MpeMappingClient();

      await client.getMunicipios();
      await client.getMunicipios();

      expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    it('junta pedidos iguais feitos ao mesmo tempo numa consulta só', async () => {
      const fetchMock = jest
        .spyOn(global, 'fetch')
        .mockImplementation(() =>
          Promise.resolve(json({ total: 1 })),
        );

      const client = new MpeMappingClient();

      const [a, b, c] = await Promise.all([
        client.getGraficoValorPorPorte({ ano_inicio: 2025 }),
        client.getGraficoValorPorPorte({ ano_inicio: 2025 }),
        client.getGraficoValorPorPorte({ ano_inicio: 2025 }),
      ]);

      expect(a).toEqual({ total: 1 });
      expect(b).toEqual(a);
      expect(c).toEqual(a);
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it('não guarda erro no cache', async () => {
      const fetchMock = jest
        .spyOn(global, 'fetch')
        .mockResolvedValueOnce(new Response(null, { status: 500 }))
        .mockResolvedValueOnce(json({ total: 2 }));

      const client = new MpeMappingClient();

      await expect(client.getAnaliseAnual({})).rejects.toThrow(
        'Serviço de dados temporariamente indisponível.',
      );

      await expect(client.getAnaliseAnual({})).resolves.toEqual({
        total: 2,
      });

      expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    it('limparCache descarta as respostas guardadas', async () => {
      const fetchMock = jest
        .spyOn(global, 'fetch')
        .mockImplementation(() =>
          Promise.resolve(json({ total: 1 })),
        );

      const client = new MpeMappingClient();

      await client.getAnaliseAnual({ ano_inicio: 2025 });
      expect(client.limparCache()).toBe(1);
      await client.getAnaliseAnual({ ano_inicio: 2025 });

      expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    it('a série mensal atual não lê nem grava o cache', async () => {
      const fetchMock = jest
        .spyOn(global, 'fetch')
        .mockImplementation(() =>
          Promise.resolve(json({ data: [] })),
        );

      const client = new MpeMappingClient();

      await client.getAnaliseMensal({});
      await client.getAnaliseMensalAtual();
      await client.getAnaliseMensalAtual();

      expect(fetchMock).toHaveBeenCalledTimes(3);
      expect(client.limparCache()).toBe(1);
    });

    it('respeita o limite de consultas simultâneas', async () => {
      process.env.MPE_MAPPING_MAX_CONCURRENCY = '1';

      const release: Array<() => void> = [];

      const fetchMock = jest
        .spyOn(global, 'fetch')
        .mockImplementation(
          () =>
            new Promise<Response>((resolve) => {
              release.push(() => resolve(json({ ok: true })));
            }),
        );

      const client = new MpeMappingClient();

      const first = client.getAnaliseAnual({ ano_inicio: 2024 });
      const second = client.getAnaliseAnual({ ano_inicio: 2025 });

      // Deixa o código assíncrono andar: só a primeira consulta pode ter saído.
      await new Promise((resolve) => setTimeout(resolve, 10));
      expect(fetchMock).toHaveBeenCalledTimes(1);

      release[0]();
      await first;
      await new Promise((resolve) => setTimeout(resolve, 10));
      expect(fetchMock).toHaveBeenCalledTimes(2);

      release[1]();
      await expect(second).resolves.toEqual({ ok: true });
    });
  });

  it('repassa 404 (recorte sem despesa) e 422 sem virar Bad Gateway', async () => {
    const detail = (status: number, mensagem: string) =>
      new Response(JSON.stringify({ detail: mensagem }), {
        status,
        headers: { 'Content-Type': 'application/json' },
      });

    jest
      .spyOn(global, 'fetch')
      .mockResolvedValueOnce(detail(404, 'Sem despesas para o filtro.'))
      .mockResolvedValueOnce(detail(422, 'Período inválido.'));

    const client = new MpeMappingClient();

    await expect(client.getAnaliseAnual({})).rejects.toMatchObject({
      status: 404,
      message: 'Sem despesas para o filtro.',
    });
    await expect(
      client.getAnaliseAnual({ ano_inicio: 2024 }),
    ).rejects.toMatchObject({
      status: 422,
      message: 'Período inválido.',
    });
  });

  it('deve transformar erro HTTP externo em Bad Gateway', async () => {
    jest
      .spyOn(global, 'fetch')
      .mockResolvedValue(
        new Response(null, {
          status: 500,
        }),
      );

    const client =
      new MpeMappingClient();

    await expect(
      client.getAnalise({}),
    ).rejects.toThrow(
      'Serviço de dados temporariamente indisponível.',
    );
  });
});
