import { Module } from '@nestjs/common';
import { LoggerModule } from 'nestjs-pino';

const prohibitedPaths = [
  'authorization',
  'cookie',
  'set-cookie',
  'x-api-key',

  'senha',
  'senhaHash',
  'token',
  'accessToken',
  'refreshToken',

  'cpf',
  'documento',
  'documentoSocio',

  'storageKey',
  'urlAssinada',

  'ocrRaw',
  'respostaBruta',

  'DATABASE_URL',

  '*.senha',
  '*.senhaHash',
  '*.token',
  '*.accessToken',
  '*.refreshToken',
  '*.cpf',
  '*.documento',
  '*.documentoSocio',
  '*.storageKey',
  '*.urlAssinada',
  '*.ocrRaw',
  '*.respostaBruta',

  'req.headers.authorization',
  'req.headers.cookie',
  'req.headers.x-api-key',
  'req.headers["x-api-key"]',
  'res.headers.set-cookie',
  'res.headers["set-cookie"]',
];

@Module({
  imports: [
    LoggerModule.forRoot({
      pinoHttp: {
        level: process.env.LOG_LEVEL ?? 'info',

        redact: {
          paths: prohibitedPaths,
          remove: true,
        },

        customProps: (request) => ({
          requestId: request.id,
        }),

        serializers: {
          req: (request) => ({
            id: request.id,
            method: request.method,
            url: request.url?.split('?')[0],
          }),

          res: (response) => ({
            statusCode: response.statusCode,
          }),

          err: (error) => ({
            type: error.name,
            message: 'internal_error',
          }),
        },

        autoLogging: {
          ignore: (request) => request.url === '/health',
        },
      },
    }),
  ],

  exports: [LoggerModule],
})
export class SafeLoggerModule {}
