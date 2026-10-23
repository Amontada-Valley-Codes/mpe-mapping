import { afterAll, beforeAll, describe, expect, it, jest } from '@jest/globals';

import { createTestApp, closeTestApp } from '../helpers/create-test-app';
import { PrismaEmpresaRepository } from '../../src/infrastructure/database/prisma/repositories/prisma-empresa.repository';

describe('ATL-0502 — Consulta de CNPJ (E2E)', () => {
  let app: Awaited<ReturnType<typeof createTestApp>>;

  const dadosEmpresa = {
    cnpj: '11222333000181',
    razaoSocial: 'Empresa de Teste LTDA',
    municipio: 'Itapipoca',
  };

  beforeAll(async () => {
    jest
      .spyOn(PrismaEmpresaRepository.prototype, 'buscarPorCnpj')
      .mockResolvedValue(null);

    global.fetch = jest.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          cnpj: dadosEmpresa.cnpj,
          razao_social: dadosEmpresa.razaoSocial,
          municipio: dadosEmpresa.municipio,
        }),
        {
          status: 200,
          headers: { 'content-type': 'application/json' },
        },
      ),
    );

    app = await createTestApp();
  });

  afterAll(async () => {
    await closeTestApp(app);
    jest.restoreAllMocks();
  });

  async function gerarCsrf() {
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/auth/csrf',
    });

    expect(response.statusCode).toBe(200);

    const body = response.json();
    const setCookie = response.headers['set-cookie'];
    const csrfCookie = Array.isArray(setCookie) ? setCookie[0] : setCookie;

    expect(csrfCookie).toBeDefined();

    return {
      token: body.data.csrfToken as string,
      cookie: csrfCookie!.split(';')[0],
    };
  }

  it('deve consultar o CNPJ e retornar os dados para confirmação', async () => {
    const csrf = await gerarCsrf();

    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/empresas',
      headers: {
        origin: 'http://localhost:3000',
        cookie: csrf.cookie,
        'x-csrf-token': csrf.token,
      },
      payload: {
        cnpj: dadosEmpresa.cnpj,
      },
    });

    expect(response.statusCode).toBe(201);
    expect(response.json()).toEqual({
      cnpj: dadosEmpresa.cnpj,
      razaoSocial: dadosEmpresa.razaoSocial,
      endereco: { municipio: dadosEmpresa.municipio },
      consultadoEm: expect.any(String),
    });
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  it('deve rejeitar CNPJ com formato inválido', async () => {
    const csrf = await gerarCsrf();

    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/empresas',
      headers: {
        origin: 'http://localhost:3000',
        cookie: csrf.cookie,
        'x-csrf-token': csrf.token,
      },
      payload: {
        cnpj: '123',
      },
    });

    expect(response.statusCode).toBe(400);
    expect(response.json().error.code).toBe('VALIDACAO_FALHOU');
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });
});
