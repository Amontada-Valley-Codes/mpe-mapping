import type { NestFastifyApplication } from '@nestjs/platform-fastify';

import { createApplication } from '../../src/main';

describe('ATL-0110 — Versionamento da API', () => {
  let app: NestFastifyApplication;

  beforeAll(async () => {
    app = await createApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/v1/ping deve retornar 200', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/ping',
    });

    expect(response.statusCode).toBe(200);

    expect(response.json()).toEqual({
      status: 'ok',
      apiVersion: 'v1',
    });
  });

  it('GET /api/ping deve retornar 404', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/api/ping',
    });

    expect(response.statusCode).toBe(404);
  });

  it('GET /ping deve retornar 404', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/ping',
    });

    expect(response.statusCode).toBe(404);
  });

  it('GET /health deve continuar acessível fora do prefixo', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/health',
    });

    expect([200, 503]).toContain(response.statusCode);
  });

  it('rota desconhecida em v1 deve retornar 404', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/rota-inexistente',
    });

    expect(response.statusCode).toBe(404);
  });

  /* adicionado temporariamente */

  it('GET /api/health deve retornar 404', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/api/health',
    });

    expect(response.statusCode).toBe(404);
  });
});
