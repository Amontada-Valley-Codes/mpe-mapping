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

export class HttpClientTimeoutError extends Error {
  constructor() {
    super('A requisição HTTP excedeu o tempo limite.');
    this.name = 'HttpClientTimeoutError';
  }
}

export class HttpClientConnectionError extends Error {
  constructor() {
    super('Não foi possível estabelecer comunicação com a API externa.');
    this.name = 'HttpClientConnectionError';
  }
}

export class HttpClientInvalidResponseError extends Error {
  constructor() {
    super('A API externa retornou uma resposta inválida.');
    this.name = 'HttpClientInvalidResponseError';
  }
}
