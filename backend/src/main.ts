import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import {
  FastifyAdapter,
  NestFastifyApplication,
} from '@nestjs/platform-fastify';

import fastifyCookie from '@fastify/cookie';
import fastifyCsrfProtection from '@fastify/csrf-protection';
import fastifyMultipart from '@fastify/multipart';

import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

import { AppModule } from './app.module';
import { loadEnv } from './config/env';
import { registerSecurityHeaders } from './common/plugins/security-headers.plugin';
import { registerCors } from './common/plugins/cors.plugin';
import { configureApiVersioning } from './common/http/api-versioning';
import { ehRotaExterna } from './common/http/rotas-externas';
import { expoeDocumentacao, hostDeEscuta } from './config/rede';

const safeRequestId = /^[A-Za-z0-9._-]{8,100}$/;

export async function createApplication(): Promise<NestFastifyApplication> {
  const env = loadEnv();

  const adapter = new FastifyAdapter({
    trustProxy: true,
    bodyLimit: 1024 * 1024,

    genReqId(request: IncomingMessage) {
      const received = request.headers['x-request-id'];

      return typeof received === 'string' && safeRequestId.test(received)
        ? received
        : randomUUID();
    },
  });

  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    adapter,
    // rawBody: o webhook do Stripe confere a assinatura sobre os bytes exatos.
    { bufferLogs: true, rawBody: true },
  );

  await app.register(fastifyMultipart, {
    limits: {
      fileSize: 10 * 1024 * 1024,
      files: 1,
    },
  });

  await app.register(fastifyCookie, {
    secret: env.COOKIE_SECRET,
  });

  await app.register(fastifyCsrfProtection);

  const fastify = app.getHttpAdapter().getInstance();

  fastify.addHook('onRequest', async (request, reply) => {
    const mutatingMethods = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

    if (!mutatingMethods.has(request.method)) {
      return;
    }

    if (request.url === '/api/v1/auth/login') {
      return;
    }

    // Webhooks não vêm do navegador; conferem a própria assinatura digital.
    if (ehRotaExterna(request.url)) {
      return;
    }

    await new Promise<void>((resolve) => {
      fastify.csrfProtection(request, reply, () => {
        resolve();
      });
    });
  });

  configureApiVersioning(app);

  const isProduction = env.NODE_ENV === 'production';

  // A documentação interativa (/docs) lista todas as rotas: só fora de produção.
  if (expoeDocumentacao(env)) {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('Atlas API')
      .setDescription(
        'API do Atlas para consulta e mapeamento de Micro e Pequenas Empresas.',
      )
      .setVersion('1.0')
      .build();

    const swaggerDocument = SwaggerModule.createDocument(app, swaggerConfig);

    SwaggerModule.setup('docs', app, swaggerDocument);
  }

  await registerSecurityHeaders(app, isProduction);

  await registerCors(app, env.FRONTEND_ORIGINS);

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  app.enableShutdownHooks();

  return app;
}

async function bootstrap() {
  const app = await createApplication();
  const env = loadEnv();

  await app.listen({
    port: env.PORT,
    host: hostDeEscuta(env),
  });
}

if (process.env.NODE_ENV !== 'test') {
  void bootstrap();
}
