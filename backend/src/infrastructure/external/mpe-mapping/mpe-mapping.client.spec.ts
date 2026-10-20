import { jest } from '@jest/globals';
import { MpeMappingClient } from './mpe-mapping.client';

describe('MpeMappingClient', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('deve consultar a análise do MPE Mapping', async () => {
    const fetchMock = jest.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          total_empresas: 88,
          micro_empresas: 38,
          pequenas_empresas: 20,
          me_epp: 58,
          demais_empresas: 30,
          percentual_me: 43.18,
          percentual_epp: 22.72,
          percentual_me_epp: 65.9,
          valor_total: 63047210.9,
          valor_me: 10915711.32,
          valor_epp: 12246358.74,
          valor_me_epp: 23162070.06,
          valor_demais: 39885140.84,
          percentual_valor_me: 17.31,
          percentual_valor_epp: 19.42,
          percentual_valor_me_epp: 36.73,
          percentual_valor_demais: 63.26,
        }),
        {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        },
      ),
    );

    global.fetch = fetchMock;

    const client = new MpeMappingClient();

    const result = await client.getAnalise({
      municipio_codigo: '001',
      ano_inicio: 2024,
      ano_fim: 2026,
    });

    expect(result.total_empresas).toBe(88);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url] = fetchMock.mock.calls[0];

    expect(String(url)).toContain('/analise');
    expect(String(url)).toContain('municipio_codigo=001');
    expect(String(url)).toContain('ano_inicio=2024');
    expect(String(url)).toContain('ano_fim=2026');
  });

  it('deve consultar os municípios', async () => {
    const fetchMock = jest.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          name: 'dv_municipios',
          elements: [
            {
              codigo_municipio: '001',
              nome_municipio: 'T.C.M.',
              codigo_municipio_ibge: null,
              codigo_municipio_geonames: null,
            },
          ],
          links: [],
        }),
        {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        },
      ),
    );

    global.fetch = fetchMock;

    const client = new MpeMappingClient();

    const result = await client.getMunicipios();

    expect(result.name).toBe('dv_municipios');
    expect(result.elements).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url] = fetchMock.mock.calls[0];

    expect(String(url)).toContain('/municipios');
  });

  it('deve transformar erro HTTP externo em Bad Gateway', async () => {
    const fetchMock = jest
      .fn<typeof fetch>()
      .mockResolvedValue(new Response(null, { status: 500 }));

    global.fetch = fetchMock;

    const client = new MpeMappingClient();

    await expect(client.getAnalise({})).rejects.toThrow(
      'O serviço externo de dados de MPE está indisponível.',
    );
  });
});
