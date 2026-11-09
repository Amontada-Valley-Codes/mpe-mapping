import { describe, expect, it, jest } from '@jest/globals';

import type { ReenfileirarProcessamentosPendentesUseCase } from '../../application/documentos/use-cases/reenfileirar-processamentos-pendentes.use-case';
import { ReenfileiradorDeDocumentosJob } from './reenfileirador-de-documentos.job';

function criar() {
  const executar = jest.fn<() => Promise<number>>();
  executar.mockResolvedValue(0);

  const job = new ReenfileiradorDeDocumentosJob({
    executar,
  } as unknown as ReenfileirarProcessamentosPendentesUseCase);

  return { executar, job };
}

describe('ReenfileiradorDeDocumentosJob', () => {
  it('executa o caso de uso a cada rodada', async () => {
    const { executar, job } = criar();

    await job.rodar();

    expect(executar).toHaveBeenCalledTimes(1);
  });

  it('não deixa uma falha escapar (o relógio continua rodando)', async () => {
    const { executar, job } = criar();
    executar.mockRejectedValue(new Error('banco fora'));

    await expect(job.rodar()).resolves.toBeUndefined();
  });

  it('rodadas não se sobrepõem', async () => {
    const { executar, job } = criar();
    let liberar: () => void = () => undefined;
    executar.mockImplementationOnce(
      () => new Promise<number>((resolve) => { liberar = () => resolve(0); }),
    );

    const primeira = job.rodar();
    await job.rodar();

    expect(executar).toHaveBeenCalledTimes(1);

    liberar();
    await primeira;

    await job.rodar();
    expect(executar).toHaveBeenCalledTimes(2);
  });

  it('não agenda nada em ambiente de teste', () => {
    const { executar, job } = criar();

    job.onModuleInit();
    job.onModuleDestroy();

    expect(executar).not.toHaveBeenCalled();
  });
});
