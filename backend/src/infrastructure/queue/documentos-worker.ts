import { Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { Worker, type Job, type WorkerOptions } from 'bullmq';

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
import { registrarEventosDoWorker, type EmissorDeEventosDoWorker } from './documentos-worker-eventos';
import { ProcessamentoEncerradoError } from './processamento-encerrado.error';
import { criarOpcoesRedis } from './redis.config';

export type ProcessadorDeDocumento = Pick<
  ProcessarDocumentoUseCase,
  'executar' | 'registrarFalhaFinal'
>;

export type ProcessadorDeJob = (
  job: Job<DadosJobDocumento>,
) => Promise<ResultadoProcessamento>;

export type WorkerBullmq = Pick<Worker<DadosJobDocumento>, 'close'> &
  EmissorDeEventosDoWorker;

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
        throw new ProcessamentoEncerradoError(
          erro.classificacao.tipo,
          erro.classificacao.codigo,
        );
      }

      throw erro;
    }
  };
}

export type OpcoesWorkerBullmq = {
  redisUrl: string;
  /** DOCUMENTOS_WORKER_CONCURRENCY. */
  concurrency: number;
  /** DOCUMENTO_OCR_TIMEOUT_MS: limite de cada etapa de leitura/OCR. */
  timeoutMs: number;
};

/**
 * Limites do consumo (ATL-0806).
 *
 * - concurrency: quantos documentos ao mesmo tempo neste processo. Renderizar
 *   PDF (canvas) e fazer OCR consomem centenas de MB, então o padrão é 2.
 * - lockDuration: por quanto tempo o job é considerado "vivo" sem renovação.
 *   Precisa ser maior que uma etapa lenta (o timeout por etapa), senão o
 *   BullMQ acharia que o job travou e o entregaria a outro worker.
 * - stalledInterval/maxStalledCount: um job que travou volta para a fila uma
 *   vez; se travar de novo, falha. Reexecutar é seguro porque o processamento
 *   é idempotente.
 */
export function criarOpcoesDoWorker(
  opcoes: Pick<OpcoesWorkerBullmq, 'concurrency' | 'timeoutMs'>,
): Pick<
  WorkerOptions,
  'concurrency' | 'lockDuration' | 'stalledInterval' | 'maxStalledCount'
> {
  return {
    concurrency: opcoes.concurrency,
    lockDuration: Math.max(60_000, opcoes.timeoutMs * 2),
    stalledInterval: 30_000,
    maxStalledCount: 1,
  };
}

export function criarFabricaBullmq(
  opcoes: OpcoesWorkerBullmq,
): FabricaDeWorker {
  return (processador) =>
    new Worker<DadosJobDocumento>(NOME_FILA_DOCUMENTOS, processador, {
      connection: criarOpcoesRedis(opcoes.redisUrl, 'worker'),
      ...criarOpcoesDoWorker(opcoes),
    });
}

/** Quanto esperar os jobs em andamento antes de forçar o fechamento. */
export const TEMPO_DE_GRACA_ENCERRAMENTO_MS = 90_000;

/** Consome a fila `documentos` enquanto o processo estiver de pé. */
export class DocumentosWorker implements OnModuleInit, OnModuleDestroy {
  private worker?: WorkerBullmq;
  private readonly logger = new Logger('DocumentosWorker');

  constructor(
    private readonly processador: ProcessadorDeDocumento,
    private readonly criarWorker: FabricaDeWorker,
    private readonly tempoDeGracaMs = TEMPO_DE_GRACA_ENCERRAMENTO_MS,
  ) {}

  onModuleInit(): void {
    this.worker = this.criarWorker(criarProcessadorDeJob(this.processador));

    registrarEventosDoWorker(this.worker, {
      logger: this.logger,
      fecharDocumento: (alvo, classificacao, contexto) =>
        this.processador.registrarFalhaFinal(alvo, classificacao, contexto),
    });
  }

  /**
   * Encerramento gracioso: para de pegar jobs novos e espera os em andamento
   * terminarem. Passado o tempo de graça, força o fechamento; o job interrompido
   * fica "travado" e volta para a fila, e a nova execução é idempotente.
   */
  async onModuleDestroy(): Promise<void> {
    const worker = this.worker;

    if (!worker) {
      return;
    }

    let timer: NodeJS.Timeout | undefined;

    const terminouAGraca = await Promise.race([
      worker.close().then(() => true),
      new Promise<false>((resolve) => {
        timer = setTimeout(() => resolve(false), this.tempoDeGracaMs);
      }),
    ]);

    if (timer) {
      clearTimeout(timer);
    }

    if (!terminouAGraca) {
      await worker.close(true);
    }
  }
}
