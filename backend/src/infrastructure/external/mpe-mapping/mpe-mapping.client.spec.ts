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