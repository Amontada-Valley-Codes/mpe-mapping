import { jest } from '@jest/globals';

import { FetchHttpClient } from './fetch-http.client';

describe('FetchHttpClient', () => {
  it('deve realizar uma requisição GET', async () => {
    const response = {
      ok: true,
      json: jest.fn<() => Promise<unknown>>(),
    };

    response.json.mockResolvedValue({
      nome: 'Empresa Teste LTDA',
    });

    jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(response as unknown as Response);

    const client = new FetchHttpClient();

    const result = await client.get<{
      nome: string;
    }>('https://api.teste.com/empresa');

    expect(result.data).toEqual({
      nome: 'Empresa Teste LTDA',
    });
  });
  it('deve lançar um erro quando a resposta HTTP não for bem-sucedida', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: false,
      status: 404,
      json: jest.fn(),
    } as unknown as Response);

    const client = new FetchHttpClient();

    await expect(client.get('https://api.teste.com/empresa')).rejects.toThrow(
      'Erro na requisição HTTP: 404',
    );
  });
});
