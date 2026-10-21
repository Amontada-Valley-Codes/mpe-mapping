import { jest } from '@jest/globals';
import { CnpjNotFoundError } from '../../application/empresas/errors/cnpj-not-found.error';
import {
  HttpClient,
  HttpClientError,
  HttpClientInvalidResponseError,
} from './http-client';
import { OpenCnpjApiProvider } from './open-cnpj-api.provider';

describe('OpenCnpjApiProvider', () => {
  const createHttpClientMock = () => {
    const get = jest.fn() as jest.MockedFunction<HttpClient['get']>;

    return { get };
  };

  it('deve consultar o CNPJ usando a URL base da API', async () => {
    const httpClient = createHttpClientMock();

    httpClient.get.mockResolvedValue({
      data: {
        cnpj: '11222333000181',
        razao_social: 'Empresa Teste LTDA',
        porte: 'ME',
        municipio: 'Fortaleza',
        cnae_fiscal: 6201501,
      },
    });

    const provider = new OpenCnpjApiProvider(
      httpClient,
      'https://api.teste.com/',
    );

    await provider.findByCnpj('11222333000181');

    expect(httpClient.get).toHaveBeenCalledWith(
      'https://api.teste.com/11222333000181',
    );
  });

  it('deve retornar os dados da empresa consultada', async () => {
    const httpClient = createHttpClientMock();

    httpClient.get.mockResolvedValue({
      data: {
        cnpj: '11222333000181',
        razao_social: 'Empresa Teste LTDA',
        porte: 'ME',
        municipio: 'Fortaleza',
        cnae_fiscal: 6201501,
      },
    });

    const provider = new OpenCnpjApiProvider(
      httpClient,
      'https://api.teste.com/',
    );

    const result = await provider.findByCnpj('11222333000181');

    expect(result).toEqual({
      cnpj: '11222333000181',
      razaoSocial: 'Empresa Teste LTDA',
      porte: 'ME',
      municipio: 'Fortaleza',
      cnaePrincipal: '6201501',
    });
  });

  it('deve rejeitar quando o CNPJ não for localizado', async () => {
    const httpClient = createHttpClientMock();

    httpClient.get.mockRejectedValue(new HttpClientError(404));

    const provider = new OpenCnpjApiProvider(
      httpClient,
      'https://api.teste.com/',
    );

    await expect(provider.findByCnpj('12345678000195')).rejects.toBeInstanceOf(
      CnpjNotFoundError,
    );
  });

  it('deve propagar erros diferentes de 404', async () => {
    const httpClient = createHttpClientMock();

    const error = {
      response: {
        status: 500,
      },
    };

    httpClient.get.mockRejectedValue(error);

    const provider = new OpenCnpjApiProvider(
      httpClient,
      'https://api.teste.com/',
    );

    await expect(provider.findByCnpj('11222333000181')).rejects.toBe(error);
  });

  it('deve montar a URL corretamente quando a URL base não termina com barra', async () => {
    const httpClient = createHttpClientMock();

    httpClient.get.mockResolvedValue({
      data: {
        cnpj: '11222333000181',
        razao_social: 'Empresa Teste LTDA',
        porte: 'ME',
        municipio: 'Fortaleza',
        cnae_fiscal: 6201501,
      },
    });

    const provider = new OpenCnpjApiProvider(
      httpClient,
      'https://api.teste.com',
    );

    await provider.findByCnpj('11222333000181');

    expect(httpClient.get).toHaveBeenCalledWith(
      'https://api.teste.com/11222333000181',
    );
  });

  it('deve rejeitar uma resposta sem razão social', async () => {
    const httpClient = createHttpClientMock();

    httpClient.get.mockResolvedValue({
      data: {
        cnpj: '11222333000181',
        porte: 'ME',
        municipio: 'Fortaleza',
        cnae_fiscal: 6201501,
      },
    });

    const provider = new OpenCnpjApiProvider(
      httpClient,
      'https://api.teste.com',
    );

    await expect(provider.findByCnpj('11222333000181')).rejects.toThrow();
  });

  it('deve rejeitar uma resposta sem município', async () => {
    const httpClient = createHttpClientMock();

    httpClient.get.mockResolvedValue({
      data: {
        cnpj: '11222333000181',
        razao_social: 'Empresa Teste LTDA',
        porte: 'ME',
        cnae_fiscal: 6201501,
      },
    });

    const provider = new OpenCnpjApiProvider(
      httpClient,
      'https://api.teste.com',
    );

    await expect(provider.findByCnpj('11222333000181')).rejects.toThrow();
  });

  it('deve rejeitar uma resposta sem porte', async () => {
    const httpClient = createHttpClientMock();

    httpClient.get.mockResolvedValue({
      data: {
        cnpj: '11222333000181',
        razao_social: 'Empresa Teste LTDA',
        municipio: 'Fortaleza',
        cnae_fiscal: 6201501,
      },
    });

    const provider = new OpenCnpjApiProvider(
      httpClient,
      'https://api.teste.com',
    );

    await expect(provider.findByCnpj('11222333000181')).rejects.toThrow();
  });

  it('deve rejeitar uma resposta sem CNAE principal', async () => {
    const httpClient = createHttpClientMock();

    httpClient.get.mockResolvedValue({
      data: {
        cnpj: '11222333000181',
        razao_social: 'Empresa Teste LTDA',
        porte: 'ME',
        municipio: 'Fortaleza',
      },
    });

    const provider = new OpenCnpjApiProvider(
      httpClient,
      'https://api.teste.com',
    );

    await expect(provider.findByCnpj('11222333000181')).rejects.toThrow();
  });

  it('deve rejeitar uma resposta sem CNPJ', async () => {
    const httpClient = createHttpClientMock();

    httpClient.get.mockResolvedValue({
      data: {
        razao_social: 'Empresa Teste LTDA',
        porte: 'ME',
        municipio: 'Fortaleza',
        cnae_fiscal: 6201501,
      },
    });

    const provider = new OpenCnpjApiProvider(
      httpClient,
      'https://api.teste.com',
    );

    await expect(provider.findByCnpj('11222333000181')).rejects.toThrow();
  });

  it('deve rejeitar uma resposta com CNAE inválido', async () => {
    const httpClient = createHttpClientMock();

    httpClient.get.mockResolvedValue({
      data: {
        cnpj: '11222333000181',
        razao_social: 'Empresa Teste LTDA',
        porte: 'ME',
        municipio: 'Fortaleza',
        cnae_fiscal: 'não numérico',
      },
    });

    const provider = new OpenCnpjApiProvider(
      httpClient,
      'https://api.teste.com',
    );

    await expect(provider.findByCnpj('11222333000181')).rejects.toThrow();
  });

  it('deve rejeitar uma resposta com porte vazio', async () => {
    const httpClient = createHttpClientMock();

    httpClient.get.mockResolvedValue({
      data: {
        cnpj: '11222333000181',
        razao_social: 'Empresa Teste LTDA',
        porte: '   ',
        municipio: 'Fortaleza',
        cnae_fiscal: 6201501,
      },
    });

    const provider = new OpenCnpjApiProvider(
      httpClient,
      'https://api.teste.com',
    );

    await expect(provider.findByCnpj('11222333000181')).rejects.toThrow();
  });

  it('deve rejeitar uma resposta com razão social vazia', async () => {
    const httpClient = createHttpClientMock();

    httpClient.get.mockResolvedValue({
      data: {
        cnpj: '11222333000181',
        razao_social: '   ',
        porte: '03',
        municipio: 'Fortaleza',
        cnae_fiscal: 6201501,
      },
    });

    const provider = new OpenCnpjApiProvider(
      httpClient,
      'https://api.teste.com',
    );

    await expect(provider.findByCnpj('11222333000181')).rejects.toThrow();
  });

  it('deve rejeitar uma resposta com município vazio', async () => {
    const httpClient = createHttpClientMock();

    httpClient.get.mockResolvedValue({
      data: {
        cnpj: '11222333000181',
        razao_social: 'Empresa Teste LTDA',
        porte: '03',
        municipio: '   ',
        cnae_fiscal: 6201501,
      },
    });

    const provider = new OpenCnpjApiProvider(
      httpClient,
      'https://api.teste.com',
    );

    await expect(provider.findByCnpj('11222333000181')).rejects.toThrow();
  });

  it('deve rejeitar um CNAE que não seja um número finito', async () => {
    const httpClient = createHttpClientMock();

    httpClient.get.mockResolvedValue({
      data: {
        cnpj: '11222333000181',
        razao_social: 'Empresa Teste LTDA',
        porte: '03',
        municipio: 'Fortaleza',
        cnae_fiscal: Number.NaN,
      },
    });

    const provider = new OpenCnpjApiProvider(
      httpClient,
      'https://api.teste.com',
    );

    await expect(provider.findByCnpj('11222333000181')).rejects.toThrow(
      HttpClientInvalidResponseError,
    );
  });
});
