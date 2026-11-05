import { describe, expect, it, jest } from '@jest/globals';

import { FilaIndisponivelError } from '../../application/documentos/errors/documento-processamento.errors';
import {
  BullmqFilaProcessamentoDocumento,
  FilaProcessamentoNaoConfigurada,
  type FilaBullmq,
} from './bullmq-fila-processamento-documento';

function criarFilaFalsa() {
  const fila = {
    add: jest.fn(),
    close: jest.fn(),
    on: jest.fn(),
  };
  fila.add.mockResolvedValue({} as never);
  fila.close.mockResolvedValue(undefined as never);

  return fila;
}

describe('BullmqFilaProcessamentoDocumento', () => {
  it('publica na fila com jobId determinístico, retry exponencial e dados mínimos', async () => {
    const falsa = criarFilaFalsa();
    const fila = new BullmqFilaProcessamentoDocumento(falsa as unknown as FilaBullmq, 3);

    await fila.enfileirar({ documentoId: 'doc1', versao: 2, requestId: 'req-12345678' });

    expect(falsa.add).toHaveBeenCalledWith(
      'processar-documento',
      { documentoId: 'doc1', versao: 2, requestId: 'req-12345678' },
      expect.objectContaining({
        jobId: 'documento:doc1:v2',
        attempts: 3,
        backoff: { type: 'exponential', delay: 2000 },
      }),
    );
  });

  it('não inclui requestId quando não há', async () => {
    const falsa = criarFilaFalsa();
    const fila = new BullmqFilaProcessamentoDocumento(falsa as unknown as FilaBullmq, 3);

    await fila.enfileirar({ documentoId: 'doc1', versao: 1 });

    expect(falsa.add.mock.calls[0]?.[1]).toEqual({ documentoId: 'doc1', versao: 1 });
  });

  it('usa o número de tentativas configurado', async () => {
    const falsa = criarFilaFalsa();
    const fila = new BullmqFilaProcessamentoDocumento(falsa as unknown as FilaBullmq, 5);

    await fila.enfileirar({ documentoId: 'doc1', versao: 1 });

    expect(falsa.add.mock.calls[0]?.[2]).toEqual(expect.objectContaining({ attempts: 5 }));
  });

  it('converte falha do Redis em FilaIndisponivelError', async () => {
    const falsa = criarFilaFalsa();
    falsa.add.mockRejectedValue(new Error("Stream isn't writeable") as never);
    const fila = new BullmqFilaProcessamentoDocumento(falsa as unknown as FilaBullmq, 3);

    await expect(fila.enfileirar({ documentoId: 'doc1', versao: 1 })).rejects.toBeInstanceOf(
      FilaIndisponivelError,
    );
  });

  it('não fica preso quando o Redis não responde', async () => {
    const falsa = criarFilaFalsa();
    falsa.add.mockReturnValue(new Promise(() => undefined) as never);
    const fila = new BullmqFilaProcessamentoDocumento(falsa as unknown as FilaBullmq, 3, 30);

    await expect(fila.enfileirar({ documentoId: 'doc1', versao: 1 })).rejects.toBeInstanceOf(
      FilaIndisponivelError,
    );
  });

  it('registra listener de erro para a conexão não derrubar o processo', () => {
    const falsa = criarFilaFalsa();

    new BullmqFilaProcessamentoDocumento(falsa as unknown as FilaBullmq, 3);

    expect(falsa.on).toHaveBeenCalledWith('error', expect.any(Function));
  });

  it('fecha a fila no encerramento', async () => {
    const falsa = criarFilaFalsa();
    const fila = new BullmqFilaProcessamentoDocumento(falsa as unknown as FilaBullmq, 3);

    await fila.onModuleDestroy();

    expect(falsa.close).toHaveBeenCalledTimes(1);
  });

  it('a fila "não configurada" sempre indica indisponibilidade', async () => {
    await expect(new FilaProcessamentoNaoConfigurada().enfileirar()).rejects.toBeInstanceOf(
      FilaIndisponivelError,
    );
  });
});
