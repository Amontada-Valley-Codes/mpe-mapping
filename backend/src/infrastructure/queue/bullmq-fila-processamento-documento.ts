import { Logger, type OnModuleDestroy } from '@nestjs/common';
import type { JobsOptions, Queue } from 'bullmq';

import { FilaIndisponivelError } from '../../application/documentos/errors/documento-processamento.errors';
import type {
  EnfileirarProcessamentoInput,
  FilaProcessamentoDocumentoPort,
} from '../../application/documentos/ports/fila-processamento-documento.port';
import { montarJobIdDocumento } from '../../application/documentos/processamento/job-id';
import {
  NOME_JOB_PROCESSAR_DOCUMENTO,
  opcoesPadraoDoJob,
  TEMPO_MAXIMO_ENFILEIRAR_MS,
  type DadosJobDocumento,
} from './documentos-queue.config';
import { descreverErroRedis } from './redis.config';

export type FilaBullmq = Pick<
  Queue<DadosJobDocumento>,
  'add' | 'close' | 'on'
>;

/** Produtor da fila `documentos`: usado pela API e pelo reenfileirador. */
export class BullmqFilaProcessamentoDocumento
  implements FilaProcessamentoDocumentoPort, OnModuleDestroy
{
  private readonly logger = new Logger('FilaDocumentos');

  constructor(
    private readonly fila: FilaBullmq,
    private readonly maxTentativas: number,
    private readonly tempoMaximoMs = TEMPO_MAXIMO_ENFILEIRAR_MS,
  ) {
    // Sem listener, um erro de conexão derrubaria o processo.
    this.fila.on('error', (erro) => {
      this.logger.warn(
        JSON.stringify({
          evento: 'redis_erro',
          papel: 'api',
          motivo: descreverErroRedis(erro),
        }),
      );
    });
  }

  async enfileirar(input: EnfileirarProcessamentoInput): Promise<void> {
    const jobId = montarJobIdDocumento(input.documentoId, input.versao);

    const dados: DadosJobDocumento = {
      documentoId: input.documentoId,
      versao: input.versao,
      ...(input.requestId ? { requestId: input.requestId } : {}),
    };

    const opcoes: JobsOptions = {
      ...opcoesPadraoDoJob(this.maxTentativas),
      // O mesmo documento e versão nunca criam dois jobs.
      jobId,
    };

    const adicionar = this.fila.add(
      NOME_JOB_PROCESSAR_DOCUMENTO,
      dados,
      opcoes,
    );

    // Se o tempo estourar, a promessa original ainda pode falhar depois.
    adicionar.catch(() => undefined);

    let timer: NodeJS.Timeout | undefined;

    try {
      await Promise.race([
        adicionar,
        new Promise<never>((_, rejeitar) => {
          timer = setTimeout(
            () => rejeitar(new FilaIndisponivelError()),
            this.tempoMaximoMs,
          );
        }),
      ]);
    } catch (erro) {
      throw erro instanceof FilaIndisponivelError
        ? erro
        : new FilaIndisponivelError();
    } finally {
      if (timer) {
        clearTimeout(timer);
      }
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.fila.close();
  }
}

/** Usada quando não há REDIS_URL: o upload salva e o documento fica pendente. */
export class FilaProcessamentoNaoConfigurada
  implements FilaProcessamentoDocumentoPort
{
  enfileirar(): Promise<void> {
    return Promise.reject(new FilaIndisponivelError());
  }
}
