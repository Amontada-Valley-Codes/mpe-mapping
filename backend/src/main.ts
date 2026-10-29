import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import {
  FastifyAdapter,
  NestFastifyApplication,
} from '@nestjs/platform-fastify';

import fastifyCookie from '@fastify/cookie';
import fastifyCsrfProtection from '@fastify/csrf-protection';
import fastifyMultipart from '@fastify/multipart';

import {
  DocumentBuilder,
  SwaggerModule,
} from '@nestjs/swagger';

import { AppModule } from './app.module';
import { loadEnv } from './config/env';
import { registerSecurityHeaders } from './common/plugins/security-headers.plugin';
import { registerCors } from './common/plugins/cors.plugin';
import { configureApiVersioning } from './common/http/api-versioning';
import { ehRotaExterna } from './common/http/rotas-externas';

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
    { bufferLogs: true },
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

  const swaggerConfig = new DocumentBuilder()
    .setTitle('Atlas API')
    .setDescription(
      'API do Atlas para consulta e mapeamento de Micro e Pequenas Empresas.',
    )
    .setVersion('1.0')
    .build();

  const swaggerDocument = SwaggerModule.createDocument(
    app,
    swaggerConfig,
  );

  SwaggerModule.setup('docs', app, swaggerDocument);

  const isProduction = env.NODE_ENV === 'production';

  // JWT_SECRET e COOKIE_SECRET têm valor de desenvolvimento no schema; em produção precisam vir do ambiente.
  if (isProduction && (!process.env.JWT_SECRET || !process.env.COOKIE_SECRET)) {
    new Logger('Bootstrap').warn(
      'JWT_SECRET/COOKIE_SECRET não definidos em produção: configure-os em .env.backend.',
    );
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
    host: '0.0.0.0',
  });
}

if (process.env.NODE_ENV !== 'test') {
  void bootstrap();
}