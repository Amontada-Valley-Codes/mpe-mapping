import 'dotenv/config';

import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';

import { WorkerModule } from './worker.module';

/**
 * Entrada do worker de documentos (processo separado da API):
 *   desenvolvimento: npm run start:worker:dev
 *   produção:        node dist/src/worker.js
 */
async function bootstrap(): Promise<void> {
  const logger = new Logger('Worker');

  const app = await NestFactory.createApplicationContext(WorkerModule);

  // SIGTERM/SIGINT: o worker termina os jobs em andamento antes de sair.
  app.enableShutdownHooks();

  logger.log('Worker de documentos iniciado.');
}

bootstrap().catch((erro: unknown) => {
  // Mensagem apenas: a stack pode carregar trechos da configuração.
  new Logger('Worker').error(
    `Falha ao iniciar o worker: ${erro instanceof Error ? erro.message : 'erro desconhecido'}`,
  );
  process.exit(1);
});
