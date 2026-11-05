import { randomUUID } from 'node:crypto';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';

const MAX_REQUEST_ID_LENGTH = 100;
const REQUEST_ID_PATTERN = /^[A-Za-z0-9._:-]+$/;

function isValidRequestId(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    value.length <= MAX_REQUEST_ID_LENGTH &&
    REQUEST_ID_PATTERN.test(value)
  );
}

export function registerRequestContext(app: NestFastifyApplication) {
  const fastify = app.getHttpAdapter().getInstance();

  fastify.addHook('onRequest', async (request, reply) => {
    const incomingRequestId = request.headers['x-request-id'];

    const requestId = isValidRequestId(incomingRequestId)
      ? incomingRequestId
      : randomUUID();

    request.id = requestId;

    reply.header('x-request-id', requestId);
  });
}
