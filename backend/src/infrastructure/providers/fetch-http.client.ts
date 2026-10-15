import { HttpClient, HttpClientResponse, HttpClientError } from './http-client';

export class FetchHttpClient implements HttpClient {
  async get<T>(url: string): Promise<HttpClientResponse<T>> {
    const response = await fetch(url);

    if (!response.ok) {
      throw new HttpClientError(response.status);
    }

    const data = await response.json();

    return { data };
  }
}
