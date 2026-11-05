import { afterEach, jest } from '@jest/globals';

import { FetchHttpClient, OPEN_CNPJ_TIMEOUT_MS } from './fetch-http.client';
import {
  HttpClientConnectionError,
  HttpClientError,
  HttpClientInvalidResponseError,
  HttpClientTimeoutError,
} from './http-client';

describe('FetchHttpClient', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it('deve realizar uma requisição GET', async () => {
    const response = {
      ok: true,
      json: jest.fn<() => Promise<unknown>>(),
    };

    response.json.mockResolvedValue({
      nome: 'Empresa Teste LTDA',
    });

    const fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(response as unknown as Response);

    const client = new FetchHttpClient();

    const result = await client.get<{ nome: string }>(
      'https://api.teste.com/empresa',
    );

    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.teste.com/empresa',
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );

    expect(result.data).toEqual({
      nome: 'Empresa Teste LTDA',
    });
  });

  it('deve lançar erro para uma resposta HTTP malsucedida', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: false,
      status: 404,
    } as Response);

    const client = new FetchHttpClient();

    await expect(
      client.get('https://api.teste.com/empresa'),
    ).rejects.toMatchObject({
      name: 'HttpClientError',
      status: 404,
    });
  });

  it('deve identificar uma falha de conexão', async () => {
    jest
      .spyOn(globalThis, 'fetch')
      .mockRejectedValue(new TypeError('Failed to fetch'));

    const client = new FetchHttpClient();

    await expect(
      client.get('https://api.teste.com/empresa'),
    ).rejects.toBeInstanceOf(HttpClientConnectionError);
  });

  it('deve identificar uma resposta JSON inválida', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: jest
        .fn<() => Promise<unknown>>()
        .mockRejectedValue(new SyntaxError('JSON inválido')),
    } as unknown as Response);

    const client = new FetchHttpClient();

    await expect(
      client.get('https://api.teste.com/empresa'),
    ).rejects.toBeInstanceOf(HttpClientInvalidResponseError);
  });

  it('deve identificar uma resposta JSON nula como inválida', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: jest.fn<() => Promise<unknown>>().mockResolvedValue(null),
    } as unknown as Response);

    const client = new FetchHttpClient();

    await expect(
      client.get('https://api.teste.com/empresa'),
    ).rejects.toBeInstanceOf(HttpClientInvalidResponseError);
  });

  it('deve usar 8 segundos como timeout padrão', async () => {
    jest.useFakeTimers();

    jest.spyOn(globalThis, 'fetch').mockImplementation(
      (_url, options) =>
        new Promise<Response>((_resolve, reject) => {
          options?.signal?.addEventListener('abort', () => {
            reject(new DOMException('Aborted', 'AbortError'));
          });
        }),
    );

    const client = new FetchHttpClient();

    const assertion = expect(
      client.get('https://api.teste.com/empresa'),
    ).rejects.toBeInstanceOf(HttpClientTimeoutError);

    await jest.advanceTimersByTimeAsync(7_999);
    expect(OPEN_CNPJ_TIMEOUT_MS).toBe(8_000);

    await jest.advanceTimersByTimeAsync(1);

    await assertion;
  });

  it('deve identificar timeout', async () => {
    jest.useFakeTimers();

    jest.spyOn(globalThis, 'fetch').mockImplementation(
      (_url, options) =>
        new Promise<Response>((_resolve, reject) => {
          options?.signal?.addEventListener('abort', () => {
            reject(new DOMException('Aborted', 'AbortError'));
          });
        }),
    );

    const client = new FetchHttpClient(100);

    const request = client.get('https://api.teste.com/empresa');

    const assertion = expect(request).rejects.toBeInstanceOf(
      HttpClientTimeoutError,
    );

    await jest.advanceTimersByTimeAsync(100);

    await assertion;
  });
});
