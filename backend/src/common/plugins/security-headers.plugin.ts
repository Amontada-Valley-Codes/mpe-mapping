import fastifyHelmet from '@fastify/helmet';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';

export async function registerSecurityHeaders(
  app: NestFastifyApplication,
  isProduction: boolean,
) {
  await app.register(fastifyHelmet, {
    strictTransportSecurity: isProduction
      ? {
          maxAge: 31_536_000,
          includeSubDomains: true,
          preload: false,
        }
      : false,
  });
}
