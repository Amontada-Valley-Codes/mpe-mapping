import { describe, expect, it, jest } from '@jest/globals';
import { UnrecoverableError, type Job } from 'bullmq';

import { FalhaProcessamentoDocumento } from '../../application/documentos/errors/documento-processamento.errors';
import type { ResultadoProcessamento } from '../../application/documentos/use-cases/processar-documento.use-case';
import type { DadosJobDocumento } from './documentos-queue.config';
import {
  criarProcessadorDeJob,
  DocumentosWorker,
  type FabricaDeWorker,
  type ProcessadorDeDocumento,
  type WorkerBullmq,
} from './documentos-worker';

function criarJob(
  extra: Partial<{ attemptsMade: number; attempts: number; id: string | undefined }> = {},
  dados: Partial<DadosJobDocumento> = {},
): Job<DadosJobDocumento> {
  return {
    id: 'id' in extra ? extra.id : 'documento:doc1:v2',
    attemptsMade: extra.attemptsMade ?? 0,
    opts: { attempts: extra.attempts ?? 3 },
    data: { documentoId: 'doc1', versao: 2, requestId: 'req-12345678', ...dados },
  } as unknown as Job<DadosJobDocumento>;
}

function criarProcessador() {
  const executar = jest.fn<ProcessadorDeDocumento['executar']>();
  executar.mockResolvedValue({ resultado: 'DESCARTADO' } as ResultadoProcessamento);

  return { executar };
}

describe('criarProcessadorDeJob', () => {
  it('converte o job em entrada do caso de uso', async () => {
    const processador = criarProcessador();

    await criarProcessadorDeJob(processador)(criarJob({ attemptsMade: 1 }));

    expect(processador.executar).toHaveBeenCalledWith({
      documentoId: 'doc1',
      versao: 2,
      jobId: 'documento:doc1:v2',
      tentativa: 2,
      maxTentativas: 3,
      requestId: 'req-12345678',
    });
  });

  it('monta o jobId determinístico se o BullMQ não informar o id', async () => {
    const processador = criarProcessador();

    await criarProcessadorDeJob(processador)(criarJob({ id: undefined }));

    expect(processador.executar).toHaveBeenCalledWith(
      expect.objectContaining({ jobId: 'documento:doc1:v2' }),
    );
  });

  it('devolve o resultado do caso de uso', async () => {
    const processador = criarProcessador();
    processador.executar.mockResolvedValue({ resultado: 'REJEITADO' });

    await expect(criarProcessadorDeJob(processador)(criarJob())).resolves.toEqual({
      resultado: 'REJEITADO',
    });
  });

  it('falha definitiva vira UnrecoverableError: o BullMQ não repete', async () => {
    const processador = criarProcessador();
    processador.executar.mockRejectedValue(
      new FalhaProcessamentoDocumento(
        { tipo: 'DEFINITIVA', codigo: 'PDF_INVALIDO' },
        true,
        new Error('x'),
      ),
    );

    const erro = await criarProcessadorDeJob(processador)(criarJob()).catch((e: unknown) => e);

    expect(erro).toBeInstanceOf(UnrecoverableError);
    expect((erro as Error).message).toBe('PDF_INVALIDO');
  });

  it('falha temporária com tentativas restantes é relançada para o BullMQ repetir', async () => {
    const processador = criarProcessador();
    const falha = new FalhaProcessamentoDocumento(
      { tipo: 'TEMPORARIA', codigo: 'ERRO_TRANSITORIO' },
      false,
      new Error('x'),
    );
    processador.executar.mockRejectedValue(falha);

    const erro = await criarProcessadorDeJob(processador)(criarJob()).catch((e: unknown) => e);

    expect(erro).toBe(falha);
    expect(erro).not.toBeInstanceOf(UnrecoverableError);
  });

  it('última tentativa temporária encerra sem novo retry', async () => {
    const processador = criarProcessador();
    processador.executar.mockRejectedValue(
      new FalhaProcessamentoDocumento(
        { tipo: 'TEMPORARIA', codigo: 'ERRO_TRANSITORIO' },
        true,
        new Error('x'),
      ),
    );

    await expect(
      criarProcessadorDeJob(processador)(criarJob({ attemptsMade: 2 })),
    ).rejects.toBeInstanceOf(UnrecoverableError);
  });

  it('erro inesperado (fora do orquestrador) é relançado como veio', async () => {
    const processador = criarProcessador();
    const inesperado = new Error('banco caiu');
    processador.executar.mockRejectedValue(inesperado);

    await expect(criarProcessadorDeJob(processador)(criarJob())).rejects.toBe(inesperado);
  });
});

describe('DocumentosWorker', () => {
  it('cria o worker ao iniciar e fecha ao encerrar', async () => {
    const close = jest.fn<() => Promise<void>>().mockResolvedValue(undefined);
    const fabrica = jest.fn<FabricaDeWorker>(
      () => ({ on: jest.fn(), close }) as unknown as WorkerBullmq,
    );

    const worker = new DocumentosWorker(criarProcessador(), fabrica);

    expect(fabrica).not.toHaveBeenCalled();

    worker.onModuleInit();
    expect(fabrica).toHaveBeenCalledTimes(1);
    expect(fabrica).toHaveBeenCalledWith(expect.any(Function));

    await worker.onModuleDestroy();
    expect(close).toHaveBeenCalledTimes(1);
  });

  it('encerrar sem ter iniciado não lança erro', async () => {
    const worker = new DocumentosWorker(
      criarProcessador(),
      jest.fn<FabricaDeWorker>(),
    );

    await expect(worker.onModuleDestroy()).resolves.toBeUndefined();
  });
});
