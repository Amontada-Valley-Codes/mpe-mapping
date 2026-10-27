import { afterEach, beforeEach, describe, expect, it } from '@jest/globals';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';

import {
  closeTestApp,
  createTestApp,
} from '../helpers/create-test-app';

describe('ATL-0603 — Limites de upload', () => {
  let app: NestFastifyApplication;

  beforeEach(async () => {
    app = await createTestApp();

    const fastify = app.getHttpAdapter().getInstance();

    fastify.post(
      '/test/upload-limits',
      {
        bodyLimit: 12 * 1024 * 1024,
      },
      async (request, reply) => {
        try {
          const parts = request.parts({
            limits: {
              fileSize: 10 * 1024 * 1024,
              files: 1,
            },
          });

          let quantidade = 0;

          for await (const part of parts) {
            if (part.type === 'file') {
              quantidade += 1;

              if (part.file.truncated) {
                return reply.status(413).send({
                  message: 'Arquivo excede o limite permitido.',
                });
              }
            }
          }

          return reply.send({ quantidade });
        } catch (error) {
          return reply.status(413).send({
            message:
              error instanceof Error
                ? error.message
                : 'Upload rejeitado.',
          });
        }
      },
    );
  });

  afterEach(async () => {
    await closeTestApp(app);
  });

  async function gerarCsrf() {
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/auth/csrf',
    });

    expect(response.statusCode).toBe(200);

    const body = response.json();
    const setCookie = response.headers['set-cookie'];

    expect(setCookie).toBeDefined();

    const csrfCookie = Array.isArray(setCookie)
      ? setCookie[0]
      : setCookie;

    const cookie = csrfCookie?.split(';')[0];

    expect(cookie).toBeDefined();

    return {
      token: body.data.csrfToken,
      cookie,
    };
  }

  it('deve rejeitar mais de um arquivo na mesma requisição', async () => {
    const csrf = await gerarCsrf();

    const boundary = '----AtlasBoundary';

    const body = [
      `--${boundary}`,
      'Content-Disposition: form-data; name="file"; filename="primeiro.pdf"',
      'Content-Type: application/pdf',
      '',
      'conteudo do primeiro arquivo',
      `--${boundary}`,
      'Content-Disposition: form-data; name="file"; filename="segundo.pdf"',
      'Content-Type: application/pdf',
      '',
      'conteudo do segundo arquivo',
      `--${boundary}--`,
      '',
    ].join('\r\n');

    const response = await app.inject({
      method: 'POST',
      url: '/test/upload-limits',
      headers: {
        origin: 'http://localhost:3000',
        cookie: csrf.cookie,
        'x-csrf-token': csrf.token,
        'content-type': `multipart/form-data; boundary=${boundary}`,
      },
      payload: body,
    });

    expect(response.statusCode).toBe(413);
  });

  it(
    'deve rejeitar arquivo maior que 10 MB',
    async () => {
      const csrf = await gerarCsrf();

      const tamanho = 10 * 1024 * 1024 + 1;
      const boundary = '----AtlasBoundary';

      const inicio = [
        `--${boundary}`,
        'Content-Disposition: form-data; name="file"; filename="arquivo-grande.pdf"',
        'Content-Type: application/pdf',
        '',
        '',
      ].join('\r\n');

      const fim = `\r\n--${boundary}--\r\n`;

      const arquivo = Buffer.alloc(tamanho, 'a');

      const payload = Buffer.concat([
        Buffer.from(inicio, 'utf8'),
        arquivo,
        Buffer.from(fim, 'utf8'),
      ]);

      const response = await app.inject({
        method: 'POST',
        url: '/test/upload-limits',
        headers: {
          origin: 'http://localhost:3000',
          cookie: csrf.cookie,
          'x-csrf-token': csrf.token,
          'content-type': `multipart/form-data; boundary=${boundary}`,
          'content-length': String(payload.length),
        },
        payload,
      });

      expect(response.statusCode).toBe(413);
    },
    30000,
  );
});