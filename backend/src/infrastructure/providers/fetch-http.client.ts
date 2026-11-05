import {
  HttpClient,
  HttpClientConnectionError,
  HttpClientError,
  HttpClientInvalidResponseError,
  HttpClientResponse,
  HttpClientTimeoutError,
} from './http-client';

export const OPEN_CNPJ_TIMEOUT_MS = 8_000;

export class FetchHttpClient implements HttpClient {
  constructor(private readonly timeoutMs = OPEN_CNPJ_TIMEOUT_MS) {}

  async get<T>(url: string): Promise<HttpClientResponse<T>> {
    const controller = new AbortController();
    let timedOut = false;

    const timeout = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, this.timeoutMs);

    try {
      let response: Response;

      try {
        response = await fetch(url, {
          signal: controller.signal,
        });
      } catch {
        if (timedOut) {
          throw new HttpClientTimeoutError();
        }

        throw new HttpClientConnectionError();
      }

      if (!response.ok) {
        throw new HttpClientError(response.status);
      }

      let data: T;

      try {
        data = (await response.json()) as T;
      } catch {
        throw new HttpClientInvalidResponseError();
      }

      if (data === null || typeof data !== 'object') {
        throw new HttpClientInvalidResponseError();
      }

      return { data };
    } finally {
      clearTimeout(timeout);
    }
  }
}
