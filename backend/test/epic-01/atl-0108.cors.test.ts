import Fastify from 'fastify';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';

import { registerCors } from '../../src/common/plugins/cors.plugin';

describe('ATL-0108 — CORS por allowlist', () => {
  const allowedOrigins = ['http://localhost:3000', 'https://atlas.example.com'];

  async function createApp() {
    const fastify = Fastify();

    const app = {
      getHttpAdapter: () => ({
        getInstance: () => fastify,
      }),
      register: fastify.register.bind(fastify),
    } as unknown as NestFastifyApplication;

    await registerCors(app, allowedOrigins);

    fastify.get('/test', async () => {
      return {
        status: 'ok',
      };
    });

    await fastify.ready();

    return fastify;
  }

  it('deve permitir frontend local autorizado', async () => {
    const app = await createApp();

    const response = await app.inject({
      method: 'GET',
      url: '/test',
      headers: {
        origin: 'http://localhost:3000',
      },
    });

    expect(response.statusCode).toBe(200);

    expect(response.headers['access-control-allow-origin']).toBe(
      'http://localhost:3000',
    );

    expect(response.headers['access-control-allow-credentials']).toBe('true');

    await app.close();
  });

  it('deve permitir frontend de produção autorizado', async () => {
    const app = await createApp();

    const response = await app.inject({
      method: 'GET',
      url: '/test',
      headers: {
        origin: 'https://atlas.example.com',
      },
    });

    expect(response.statusCode).toBe(200);

    expect(response.headers['access-control-allow-origin']).toBe(
      'https://atlas.example.com',
    );

    expect(response.headers['access-control-allow-credentials']).toBe('true');

    await app.close();
  });

  it('deve rejeitar origem desconhecida com 403', async () => {
    const app = await createApp();

    const response = await app.inject({
      method: 'GET',
      url: '/test',
      headers: {
        origin: 'https://evil.example.com',
      },
    });

    expect(response.statusCode).toBe(403);

    expect(response.json()).toMatchObject({
      error: {
        code: 'ORIGIN_NAO_PERMITIDA',
        message: 'Origem não permitida.',
      },
    });

    await app.close();
  });

  it('deve rejeitar subdomínio não listado', async () => {
    const app = await createApp();

    const response = await app.inject({
      method: 'GET',
      url: '/test',
      headers: {
        origin: 'https://sub.atlas.example.com',
      },
    });

    expect(response.statusCode).toBe(403);

    await app.close();
  });

  it('deve rejeitar origem com protocolo diferente', async () => {
    const app = await createApp();

    const response = await app.inject({
      method: 'GET',
      url: '/test',
      headers: {
        origin: 'http://atlas.example.com',
      },
    });

    expect(response.statusCode).toBe(403);

    await app.close();
  });

  it('deve rejeitar origem com porta diferente', async () => {
    const app = await createApp();

    const response = await app.inject({
      method: 'GET',
      url: '/test',
      headers: {
        origin: 'http://localhost:5173',
      },
    });

    expect(response.statusCode).toBe(403);

    await app.close();
  });

  it('deve permitir requisição sem Origin', async () => {
    const app = await createApp();

    const response = await app.inject({
      method: 'GET',
      url: '/test',
    });

    expect(response.statusCode).toBe(200);

    expect(response.headers['access-control-allow-origin']).toBeUndefined();

    await app.close();
  });

  it('deve responder preflight OPTIONS para origem autorizada', async () => {
    const app = await createApp();

    const response = await app.inject({
      method: 'OPTIONS',
      url: '/test',
      headers: {
        origin: 'http://localhost:3000',
        'access-control-request-method': 'POST',
        'access-control-request-headers': 'authorization,content-type',
      },
    });

    expect(response.statusCode).toBe(204);

    expect(response.headers['access-control-allow-origin']).toBe(
      'http://localhost:3000',
    );

    expect(response.headers['access-control-allow-credentials']).toBe('true');

    expect(response.headers['access-control-allow-methods']).toContain('POST');

    expect(
      response.headers['access-control-allow-headers']?.toLowerCase(),
    ).toContain('authorization');

    await app.close();
  });

  it('não deve usar wildcard quando credentials está habilitado', async () => {
    const app = await createApp();

    const response = await app.inject({
      method: 'GET',
      url: '/test',
      headers: {
        origin: 'http://localhost:3000',
      },
    });

    expect(response.headers['access-control-allow-origin']).not.toBe('*');

    expect(response.headers['access-control-allow-credentials']).toBe('true');

    await app.close();
  });

  it('não deve revelar a allowlist ao rejeitar origem', async () => {
    const app = await createApp();

    const response = await app.inject({
      method: 'GET',
      url: '/test',
      headers: {
        origin: 'https://evil.example.com',
      },
    });

    expect(response.statusCode).toBe(403);

    const body = response.body;

    expect(body).not.toContain('localhost:3000');
    expect(body).not.toContain('atlas.example.com');

    await app.close();
  });
});
