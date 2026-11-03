import { Module } from '@nestjs/common';

import { ProcessarDocumentoUseCase } from './application/documentos/use-cases/processar-documento.use-case';
import { loadEnv } from './config/env';
import { PrismaModule } from './infrastructure/database/prisma/prisma.module';
import {
  criarFabricaBullmq,
  DocumentosWorker,
} from './infrastructure/queue/documentos-worker';
import { DocumentosProcessamentoModule } from './presentation/documentos/documentos-processamento.module';
import { ReenfileiradorDeDocumentosJob } from './presentation/documentos/reenfileirador-de-documentos.job';

const env = loadEnv();

/**
 * Processo separado da API: consome a fila de documentos e reenfileira o que
 * ficou pendente. Não registra controllers, então não abre porta HTTP.
 */
@Module({
  imports: [PrismaModule, DocumentosProcessamentoModule],

  providers: [
    {
      provide: DocumentosWorker,
      useFactory: (processar: ProcessarDocumentoUseCase) => {
        if (!env.REDIS_URL) {
          throw new Error('REDIS_URL é obrigatória para executar o worker.');
        }

        return new DocumentosWorker(
          processar,
          criarFabricaBullmq({
            redisUrl: env.REDIS_URL,
            concurrency: env.DOCUMENTOS_WORKER_CONCURRENCY,
            timeoutMs: env.DOCUMENTO_OCR_TIMEOUT_MS,
          }),
        );
      },
      inject: [ProcessarDocumentoUseCase],
    },

    ReenfileiradorDeDocumentosJob,
  ],
})
export class WorkerModule {}
