import type { OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { UnrecoverableError, Worker, type Job } from 'bullmq';

import { FalhaProcessamentoDocumento } from '../../application/documentos/errors/documento-processamento.errors';
import { montarJobIdDocumento } from '../../application/documentos/processamento/job-id';
import type {
  ProcessarDocumentoUseCase,
  ResultadoProcessamento,
} from '../../application/documentos/use-cases/processar-documento.use-case';
import {
  NOME_FILA_DOCUMENTOS,
  type DadosJobDocumento,
} from './documentos-queue.config';
import { criarOpcoesRedis } from './redis.config';

export type ProcessadorDeDocumento = Pick<ProcessarDocumentoUseCase, 'executar'>;

export type ProcessadorDeJob = (
  job: Job<DadosJobDocumento>,
) => Promise<ResultadoProcessamento>;

export type WorkerBullmq = Pick<Worker<DadosJobDocumento>, 'on' | 'close'>;

export type FabricaDeWorker = (processador: ProcessadorDeJob) => WorkerBullmq;

/**
 * Traduz o job do BullMQ para o caso de uso. O worker só executa: as regras
 * ficam no orquestrador.
 *
 * Retry: o BullMQ repete falhas temporárias com backoff. Quando o orquestrador
 * diz que a falha está encerrada (definitiva ou tentativas esgotadas), lançamos
 * UnrecoverableError para o BullMQ não tentar de novo.
 */
export function criarProcessadorDeJob(
  processador: ProcessadorDeDocumento,
): ProcessadorDeJob {
  return async (job) => {
    try {
      return await processador.executar({
        documentoId: job.data.documentoId,
        versao: job.data.versao,
        jobId: job.id ?? montarJobIdDocumento(job.data.documentoId, job.data.versao),
        tentativa: job.attemptsMade + 1,
        maxTentativas: job.opts.attempts ?? 1,
        requestId: job.data.requestId,
      });
    } catch (erro) {
      if (erro instanceof FalhaProcessamentoDocumento && erro.encerrada) {
        throw new UnrecoverableError(erro.classificacao.codigo);
      }

      throw erro;
    }
  };
}

export type OpcoesWorkerBullmq = {
  redisUrl: string;
  concurrency: number;
};

export function criarFabricaBullmq(
  opcoes: OpcoesWorkerBullmq,
): FabricaDeWorker {
  return (processador) =>
    new Worker<DadosJobDocumento>(NOME_FILA_DOCUMENTOS, processador, {
      connection: criarOpcoesRedis(opcoes.redisUrl, 'worker'),
      concurrency: opcoes.concurrency,
    });
}

/** Consome a fila `documentos` enquanto o processo estiver de pé. */
export class DocumentosWorker implements OnModuleInit, OnModuleDestroy {
  private worker?: WorkerBullmq;

  constructor(
    private readonly processador: ProcessadorDeDocumento,
    private readonly criarWorker: FabricaDeWorker,
  ) {}

  onModuleInit(): void {
    this.worker = this.criarWorker(criarProcessadorDeJob(this.processador));
  }

  /** close() espera os jobs em andamento terminarem antes de soltar a conexão. */
  async onModuleDestroy(): Promise<void> {
    await this.worker?.close();
  }
}
