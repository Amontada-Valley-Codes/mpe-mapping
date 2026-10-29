import fastifyCors from '@fastify/cors';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';

import { ehRotaExterna } from '../http/rotas-externas';

export async function registerCors(
  app: NestFastifyApplication,
  origins: string[],
): Promise<void> {
  const allowedOrigins = new Set(
    origins.map((origin) => new URL(origin).origin),
  );

  const fastify = app.getHttpAdapter().getInstance();

  fastify.addHook('onRequest', async (request, reply) => {
    const origin = request.headers.origin;

    const mutatingMethods = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

    // O preflight OPTIONS é tratado pelo @fastify/cors.
    if (request.method === 'OPTIONS') {
      return;
    }

    // Webhooks não vêm do navegador e não mandam Origin.
    if (ehRotaExterna(request.url)) {
      return;
    }

    // Se informou Origin, ela precisa estar na allowlist.
    if (origin && !allowedOrigins.has(origin)) {
      return reply.status(403).send({
        error: {
          code: 'ORIGIN_NAO_PERMITIDA',
          message: 'Origem não permitida.',
          requestId: request.id,
        },
      });
    }

    // Requisições mutáveis precisam informar Origin.
    if (mutatingMethods.has(request.method) && !origin) {
      return reply.status(403).send({
        error: {
          code: 'ORIGIN_NAO_INFORMADA',
          message: 'Origem não informada.',
          requestId: request.id,
        },
      });
    }
  });

  await app.register(fastifyCors, {
    origin(origin, callback) {
      if (!origin) {
        callback(null, true);
        return;
      }

      callback(null, allowedOrigins.has(origin));
    },

    credentials: true,

    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],

    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'X-Request-Id',
      'X-CSRF-Token',
    ],

    exposedHeaders: ['X-Request-Id'],

    maxAge: 600,
  });
}
