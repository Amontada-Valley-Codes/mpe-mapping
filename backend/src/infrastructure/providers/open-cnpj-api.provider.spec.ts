import { jest } from '@jest/globals';
import { CnpjNotFoundError } from '../../application/empresas/errors/cnpj-not-found.error';
import {
  HttpClient,
  HttpClientConnectionError,
  HttpClientError,
  HttpClientInvalidResponseError,
  HttpClientTimeoutError,
} from './http-client';
import { OpenCnpjApiProvider } from './open-cnpj-api.provider';

describe('OpenCnpjApiProvider', () => {
  const CNPJ = '11222333000181';
  const AGORA = new Date('2026-01-01T12:00:00.000Z');

  const respostaValida = () => ({
    cnpj: CNPJ,
    razao_social: 'Empresa Teste LTDA',
    nome_fantasia: 'Empresa Teste',
    situacao_cadastral: 'Ativa',
    cep: '60000000',
    logradouro: 'Rua Teste',
    numero: '100',
    bairro: 'Centro',
    municipio: 'Fortaleza',
    uf: 'CE',
    QSA: [
      {
        nome_socio: 'Maria da Silva',
        qualificacao_socio: 'Sócio-Administrador',
        cnpj_cpf_socio: '***123456**',
      },
    ],
    porte_empresa: 'ME',
  });

  const createHttpClientMock = () => {
    const get = jest.fn() as jest.MockedFunction<HttpClient['get']>;

    return { get };
  };

  const criarProvider = (
    resposta: unknown,
    baseUrl = 'https://api.teste.com/',
  ) => {
    const httpClient = createHttpClientMock();
    httpClient.get.mockResolvedValue({ data: resposta } as never);

    return {
      httpClient,
      provider: new OpenCnpjApiProvider(httpClient, baseUrl, () => AGORA),
    };
  };

  it('deve consultar o CNPJ usando a URL base da API', async () => {
    const { httpClient, provider } = criarProvider(respostaValida());

    await provider.findByCnpj(CNPJ);

    expect(httpClient.get).toHaveBeenCalledWith(
      'https://api.teste.com/11222333000181',
    );
  });

  it('deve montar a URL corretamente quando a URL base não termina com barra', async () => {
    const { httpClient, provider } = criarProvider(
      respostaValida(),
      'https://api.teste.com',
    );

    await provider.findByCnpj(CNPJ);

    expect(httpClient.get).toHaveBeenCalledWith(
      'https://api.teste.com/11222333000181',
    );
  });

  it('deve converter a resposta externa para o contrato interno', async () => {
    const { provider } = criarProvider(respostaValida());

    await expect(provider.findByCnpj(CNPJ)).resolves.toEqual({
      cnpj: CNPJ,
      razaoSocial: 'Empresa Teste LTDA',
      nomeFantasia: 'Empresa Teste',
      situacaoCadastral: 'Ativa',
      endereco: {
        cep: '60000000',
        logradouro: 'Rua Teste',
        numero: '100',
        bairro: 'Centro',
        municipio: 'Fortaleza',
        uf: 'CE',
      },
      socios: [
        { nome: 'Maria da Silva', qualificacao: 'Sócio-Administrador' },
      ],
      consultadoEm: AGORA,
    });
  });

  it('não deve expor campos externos que não fazem parte do contrato', async () => {
    const { provider } = criarProvider(respostaValida());

    const resultado = await provider.findByCnpj(CNPJ);

    expect(JSON.stringify(resultado)).not.toContain('cnpj_cpf_socio');
    expect(resultado).not.toHaveProperty('porte_empresa');
  });

  it('deve aceitar uma resposta com apenas os campos obrigatórios', async () => {
    const { provider } = criarProvider({
      cnpj: CNPJ,
      razao_social: 'Empresa Teste LTDA',
    });

    const resultado = await provider.findByCnpj(CNPJ);

    expect(resultado).toEqual({
      cnpj: CNPJ,
      razaoSocial: 'Empresa Teste LTDA',
      consultadoEm: AGORA,
    });
    expect(resultado).not.toHaveProperty('endereco');
    expect(resultado).not.toHaveProperty('socios');
  });

  it('deve aceitar CNPJ formatado na resposta e devolvê-lo com 14 dígitos', async () => {
    const { provider } = criarProvider({
      ...respostaValida(),
      cnpj: '11.222.333/0001-81',
    });

    const resultado = await provider.findByCnpj(CNPJ);

    expect(resultado.cnpj).toBe(CNPJ);
  });

  it('deve usar o relógio padrão para registrar a data da consulta', async () => {
    const httpClient = createHttpClientMock();
    httpClient.get.mockResolvedValue({ data: respostaValida() } as never);
    const provider = new OpenCnpjApiProvider(httpClient, 'https://api.teste.com');

    const antes = Date.now();
    const resultado = await provider.findByCnpj(CNPJ);

    expect(resultado.consultadoEm).toBeInstanceOf(Date);
    expect(resultado.consultadoEm.getTime()).toBeGreaterThanOrEqual(antes);
  });

  it('deve descartar CEP e UF malformados sem invalidar a consulta', async () => {
    const { provider } = criarProvider({
      ...respostaValida(),
      cep: '123',
      uf: 'CEARA',
    });

    const resultado = await provider.findByCnpj(CNPJ);

    expect(resultado.endereco).not.toHaveProperty('cep');
    expect(resultado.endereco).not.toHaveProperty('uf');
    expect(resultado.endereco?.municipio).toBe('Fortaleza');
  });

  it('deve normalizar CEP formatado e UF em minúsculas', async () => {
    const { provider } = criarProvider({
      ...respostaValida(),
      cep: '60.000-000',
      uf: 'ce',
    });

    const resultado = await provider.findByCnpj(CNPJ);

    expect(resultado.endereco?.cep).toBe('60000000');
    expect(resultado.endereco?.uf).toBe('CE');
  });

  it('deve ignorar sócios sem nome e omitir a lista quando ficar vazia', async () => {
    const { provider } = criarProvider({
      ...respostaValida(),
      QSA: [{ qualificacao_socio: 'Sócio' }, null, 'texto'],
    });

    const resultado = await provider.findByCnpj(CNPJ);

    expect(resultado).not.toHaveProperty('socios');
  });

  it('deve rejeitar um QSA que não seja uma lista', async () => {
    const { provider } = criarProvider({ ...respostaValida(), QSA: 'x' });

    await expect(provider.findByCnpj(CNPJ)).rejects.toBeInstanceOf(
      HttpClientInvalidResponseError,
    );
  });

  it.each([
    ['sem razão social', { razao_social: undefined }],
    ['com razão social vazia', { razao_social: '   ' }],
    ['com razão social que não é texto', { razao_social: 123 }],
    ['sem CNPJ', { cnpj: undefined }],
    ['com CNPJ vazio', { cnpj: '  ' }],
    ['com CNPJ diferente do consultado', { cnpj: '12345678000195' }],
  ])('deve rejeitar uma resposta %s', async (_descricao, alteracao) => {
    const { provider } = criarProvider({ ...respostaValida(), ...alteracao });

    await expect(provider.findByCnpj(CNPJ)).rejects.toBeInstanceOf(
      HttpClientInvalidResponseError,
    );
  });

  it.each([
    ['nula', null],
    ['texto', 'texto'],
    ['lista', []],
  ])('deve rejeitar uma resposta %s', async (_descricao, resposta) => {
    const { provider } = criarProvider(resposta);

    await expect(provider.findByCnpj(CNPJ)).rejects.toBeInstanceOf(
      HttpClientInvalidResponseError,
    );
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

  it.each([
    ['status 500', new HttpClientError(500)],
    ['timeout', new HttpClientTimeoutError()],
    ['falha de conexão', new HttpClientConnectionError()],
  ])('deve propagar o erro de %s sem alterá-lo', async (_descricao, erro) => {
    const httpClient = createHttpClientMock();
    httpClient.get.mockRejectedValue(erro);

    const provider = new OpenCnpjApiProvider(
      httpClient,
      'https://api.teste.com/',
    );

    await expect(provider.findByCnpj(CNPJ)).rejects.toBe(erro);
  });
});
