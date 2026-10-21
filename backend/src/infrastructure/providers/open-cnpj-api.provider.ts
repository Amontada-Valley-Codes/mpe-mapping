import { CnpjNotFoundError } from '../../application/empresas/errors/cnpj-not-found.error';
import { DadosCnpjRFB } from '../../domain/empresas/dados-cnpj-rfb';
import { OpenCnpjProvider } from '../../domain/empresas/open-cnpj.provider';
import {
  HttpClient,
  HttpClientError,
  HttpClientInvalidResponseError,
} from './http-client';
import { OpenCnpjApiResponse } from './open-cnpj-api.response';

export class OpenCnpjApiProvider implements OpenCnpjProvider {
  constructor(
    private readonly httpClient: HttpClient,
    private readonly baseUrl: string,
  ) {}

  async findByCnpj(cnpj: string): Promise<DadosCnpjRFB> {
    try {
      const url = `${this.baseUrl.replace(/\/$/, '')}/${cnpj}`;

      const response = await this.httpClient.get<OpenCnpjApiResponse>(url);

      const dados = response.data;

      if (
        !dados ||
        typeof dados !== 'object' ||
        typeof dados.cnpj !== 'string' ||
        !dados.cnpj.trim() ||
        typeof dados.razao_social !== 'string' ||
        !dados.razao_social.trim() ||
        typeof dados.porte !== 'string' ||
        !dados.porte.trim() ||
        typeof dados.municipio !== 'string' ||
        !dados.municipio.trim() ||
        typeof dados.cnae_fiscal !== 'number' ||
        !Number.isFinite(dados.cnae_fiscal)
      ) {
        throw new HttpClientInvalidResponseError();
      }

      return {
        cnpj: dados.cnpj,
        razaoSocial: dados.razao_social,
        porte: dados.porte,
        municipio: dados.municipio,
        cnaePrincipal: String(dados.cnae_fiscal),
      };
    } catch (error: unknown) {
      if (error instanceof HttpClientError && error.status === 404) {
        throw new CnpjNotFoundError();
      }

      throw error;
    }
  }
}
