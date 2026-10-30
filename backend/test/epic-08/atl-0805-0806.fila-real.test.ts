import 'dotenv/config';

import { randomUUID } from 'node:crypto';

import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { Queue, QueueEvents, Worker } from 'bullmq';

import { FalhaProcessamentoDocumento } from '../../src/application/documentos/errors/documento-processamento.errors';
import type { ResultadoProcessamento } from '../../src/application/documentos/use-cases/processar-documento.use-case';
import { BullmqFilaProcessamentoDocumento } from '../../src/infrastructure/queue/bullmq-fila-processamento-documento';
import {
  NOME_FILA_DOCUMENTOS,
  type DadosJobDocumento,
} from '../../src/infrastructure/queue/documentos-queue.config';
import {
  criarOpcoesDoWorker,
  criarProcessadorDeJob,
  type ProcessadorDeDocumento,
} from '../../src/infrastructure/queue/documentos-worker';
import { criarOpcoesRedis } from '../../src/infrastructure/queue/redis.config';

/**
 * BullMQ de verdade (publicar, consumir, retentar, limitar concorrência).
 *
 * Só roda com um Redis descartável apontado por REDIS_TEST_URL, por exemplo:
 *   docker run --rm -p 6390:6379 redis:7-alpine
 *   REDIS_TEST_URL=redis://127.0.0.1:6390 npm test -- atl-0805-0806
 *
 * Cada execução usa um prefixo próprio; nada do ambiente real é tocado.
 */
const REDIS_TEST_URL = process.env.REDIS_TEST_URL;
const descreverComRedis = REDIS_TEST_URL ? describe : describe.skip;

const OK: ResultadoProcessamento = { resultado: 'DESCARTADO' };

async function esperar(condicao: () => boolean, ms = 15_000): Promise<void> {
  const limite = Date.now() + ms;

  while (!condicao()) {
    if (Date.now() > limite) {
      throw new Error('Tempo esgotado esperando a condição.');
    }

    await new Promise((resolve) => setTimeout(resolve, 25));
  }
}

jest.setTimeout(30_000);

descreverComRedis('ATL-0805/0806 — fila real (Redis)', () => {
  // Cada teste usa uma fila própria (prefixo novo): workers e jobs de um teste
  // nunca competem com os de outro.
  let prefix = '';
  const conexaoApi = () => criarOpcoesRedis(REDIS_TEST_URL!, 'api');
  const conexaoWorker = () => criarOpcoesRedis(REDIS_TEST_URL!, 'worker');

  const abertos: { close(): Promise<void> }[] = [];

  function criarFila(maxTentativas = 3) {
    const queue = new Queue<DadosJobDocumento>(NOME_FILA_DOCUMENTOS, {
      connection: conexaoApi(),
      prefix,
    });
    abertos.push(queue);

    return {
      queue,
      fila: new BullmqFilaProcessamentoDocumento(queue, maxTentativas),
    };
  }

  function criarWorker(
    processador: Pick<ProcessadorDeDocumento, 'executar'>,
    concurrency = 2,
  ) {
    const worker = new Worker<DadosJobDocumento>(
      NOME_FILA_DOCUMENTOS,
      criarProcessadorDeJob({
        executar: processador.executar,
        registrarFalhaFinal: async () => undefined,
      }),
      {
        connection: conexaoWorker(),
        prefix,
        ...criarOpcoesDoWorker({ concurrency, timeoutMs: 60_000 }),
      },
    );
    worker.on('error', () => undefined);
    abertos.push(worker);

    return worker;
  }

  beforeEach(() => {
    prefix = `atlas-teste-${randomUUID()}`;
  });

  afterEach(async () => {
    // Workers primeiro: param de pegar jobs antes de a fila ser apagada.
    const itens = abertos.splice(0).reverse();

    await Promise.all(itens.map((item) => item.close().catch(() => undefined)));

    const limpeza = new Queue(NOME_FILA_DOCUMENTOS, {
      connection: conexaoApi(),
      prefix,
    });
    await limpeza.obliterate({ force: true }).catch(() => undefined);
    await limpeza.close();
  });

  it('publica e consome um job com os dados do documento', async () => {
    const { fila } = criarFila();
    const executar = jest.fn<ProcessadorDeDocumento['executar']>().mockResolvedValue(OK);
    criarWorker({ executar });

    await fila.enfileirar({ documentoId: 'doc-publica', versao: 1, requestId: 'req-12345678' });
    await esperar(() => executar.mock.calls.length === 1);

    expect(executar).toHaveBeenCalledWith(
      expect.objectContaining({
        documentoId: 'doc-publica',
        versao: 1,
        jobId: 'documento:doc-publica:v1',
        tentativa: 1,
        maxTentativas: 3,
        requestId: 'req-12345678',
      }),
    );
  });

  it('o mesmo documento e versão não geram dois jobs', async () => {
    const { fila, queue } = criarFila();

    await fila.enfileirar({ documentoId: 'doc-duplicado', versao: 1 });
    await fila.enfileirar({ documentoId: 'doc-duplicado', versao: 1 });

    const jobs = (await queue.getJobs(['waiting', 'delayed', 'active', 'completed'])).filter(
      (job) => job.data.documentoId === 'doc-duplicado',
    );

    expect(jobs).toHaveLength(1);
  });

  it('versões diferentes geram jobs diferentes', async () => {
    const { fila, queue } = criarFila();

    await fila.enfileirar({ documentoId: 'doc-versoes', versao: 1 });
    await fila.enfileirar({ documentoId: 'doc-versoes', versao: 2 });

    const jobs = (await queue.getJobs(['waiting', 'delayed', 'active', 'completed'])).filter(
      (job) => job.data.documentoId === 'doc-versoes',
    );

    expect(jobs.map((job) => job.id).sort()).toEqual([
      'documento:doc-versoes:v1',
      'documento:doc-versoes:v2',
    ]);
  });

  it('falha temporária é repetida com backoff até dar certo', async () => {
    const { fila } = criarFila(3);
    const instantes: number[] = [];
    const tentativas: number[] = [];

    const executar = jest
      .fn<ProcessadorDeDocumento['executar']>()
      .mockImplementation(async (entrada) => {
        instantes.push(Date.now());
        tentativas.push(entrada.tentativa);

        if (entrada.tentativa < 3) {
          throw new FalhaProcessamentoDocumento(
            { tipo: 'TEMPORARIA', codigo: 'ERRO_TRANSITORIO' },
            false,
            new Error('OCR fora do ar'),
          );
        }

        return OK;
      });
    criarWorker({ executar });

    await fila.enfileirar({ documentoId: 'doc-retry', versao: 1 });
    await esperar(() => executar.mock.calls.length === 3, 20_000);

    expect(tentativas).toEqual([1, 2, 3]);
    // backoff exponencial de 2s: ~2s antes da 2ª tentativa e ~4s antes da 3ª
    expect(instantes[1]! - instantes[0]!).toBeGreaterThanOrEqual(1_800);
    expect(instantes[2]! - instantes[1]!).toBeGreaterThanOrEqual(3_800);
  }, 30_000);

  it('falha definitiva não é repetida', async () => {
    const { fila, queue } = criarFila(3);
    const executar = jest.fn<ProcessadorDeDocumento['executar']>().mockRejectedValue(
      new FalhaProcessamentoDocumento(
        { tipo: 'DEFINITIVA', codigo: 'PDF_INVALIDO' },
        true,
        new Error('pdf quebrado'),
      ),
    );
    criarWorker({ executar });

    await fila.enfileirar({ documentoId: 'doc-definitiva', versao: 1 });

    // Com backoff de 2s, uma 2ª tentativa apareceria dentro desta janela.
    await new Promise((resolve) => setTimeout(resolve, 3_000));

    expect(executar).toHaveBeenCalledTimes(1);

    const falhos = await queue.getFailed();
    const job = falhos.find((item) => item.data.documentoId === 'doc-definitiva');
    expect(job?.failedReason).toBe('PDF_INVALIDO');
  }, 15_000);

  it('respeita o limite de concorrência', async () => {
    const { fila } = criarFila();
    let simultaneos = 0;
    let maximo = 0;
    let concluidos = 0;

    const executar = jest
      .fn<ProcessadorDeDocumento['executar']>()
      .mockImplementation(async () => {
        simultaneos += 1;
        maximo = Math.max(maximo, simultaneos);
        await new Promise((resolve) => setTimeout(resolve, 150));
        simultaneos -= 1;
        concluidos += 1;

        return OK;
      });
    criarWorker({ executar }, 2);

    for (let i = 0; i < 6; i += 1) {
      await fila.enfileirar({ documentoId: `doc-conc-${i}`, versao: 1 });
    }

    await esperar(() => concluidos === 6);

    expect(maximo).toBe(2);
  });

  it('os eventos do BullMQ refletem a conclusão do job', async () => {
    const { fila } = criarFila();
    const eventos = new QueueEvents(NOME_FILA_DOCUMENTOS, {
      connection: conexaoWorker(),
      prefix,
    });
    abertos.push(eventos);
    await eventos.waitUntilReady();

    const concluidos: string[] = [];
    eventos.on('completed', ({ jobId }) => concluidos.push(jobId));

    criarWorker({ executar: jest.fn<ProcessadorDeDocumento['executar']>().mockResolvedValue(OK) });

    await fila.enfileirar({ documentoId: 'doc-evento', versao: 1 });
    await esperar(() => concluidos.includes('documento:doc-evento:v1'));
  });
});
