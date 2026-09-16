import fastifyCors from '@fastify/cors';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';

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

    // Requisições não mutáveis não exigem Origin.
    if (!mutatingMethods.has(request.method)) {
      return;
    }

    // Requisições mutáveis precisam informar Origin.
    if (!origin) {
      return reply.status(403).send({
        error: {
          code: 'ORIGIN_NAO_INFORMADA',
          message: 'Origem não informada.',
          requestId: request.id,
        },
      });
    }

    // Permite somente origens presentes na allowlist.
    if (allowedOrigins.has(origin)) {
      return;
    }

    return reply.status(403).send({
      error: {
        code: 'ORIGIN_NAO_PERMITIDA',
        message: 'Origem não permitida.',
        requestId: request.id,
      },
    });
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
