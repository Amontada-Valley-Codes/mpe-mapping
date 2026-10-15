export interface HttpClientResponse<T> {
  data: T;
}

export interface HttpClient {
  get<T>(url: string): Promise<HttpClientResponse<T>>;
}

export class HttpClientError extends Error {
  constructor(public readonly status: number) {
    super(`Erro na requisição HTTP: ${status}`);
    this.name = 'HttpClientError';
  }
}
