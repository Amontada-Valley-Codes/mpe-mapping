import { describe, expect, it, jest } from '@jest/globals';

import { FakeUnitOfWork } from '../../../testing/fakes/fake-unit-of-work';
import { FilaIndisponivelError } from '../errors/documento-processamento.errors';
import type { FilaProcessamentoDocumentoPort } from '../ports/fila-processamento-documento.port';
import { montarJobIdDocumento } from '../processamento/job-id';
import {
  ESPERA_MINIMA_PARA_REENFILEIRAR_MS,
  ReenfileirarProcessamentosPendentesUseCase,
} from './reenfileirar-processamentos-pendentes.use-case';

async function criarCenario() {
  const unitOfWork = new FakeUnitOfWork();
  const fila = {
    enfileirar: jest.fn<FilaProcessamentoDocumentoPort['enfileirar']>(),
  };
  fila.enfileirar.mockResolvedValue(undefined);

  const useCase = new ReenfileirarProcessamentosPendentesUseCase(unitOfWork, fila);

  const novo = async (id: string, antigoMs: number) => {
    const p = await unitOfWork.processamentos.criar({
      documentoId: id,
      versao: 1,
      jobId: montarJobIdDocumento(id, 1),
    });
    p.criadoEm = new Date(Date.now() - antigoMs);
    return p;
  };

  return { unitOfWork, fila, useCase, novo };
}

describe('ReenfileirarProcessamentosPendentesUseCase', () => {
  it('enfileira os pendentes antigos e marca como enfileirados', async () => {
    const c = await criarCenario();
    await c.novo('doc-a', ESPERA_MINIMA_PARA_REENFILEIRAR_MS + 5000);

    const total = await c.useCase.executar();

    expect(total).toBe(1);
    expect(c.fila.enfileirar).toHaveBeenCalledWith({ documentoId: 'doc-a', versao: 1 });

    const p = await c.unitOfWork.processamentos.buscarPorDocumentoId('doc-a');
    expect(p?.enfileiradoEm).toBeInstanceOf(Date);
  });

  it('não mexe em pendentes recentes: o upload ainda pode estar publicando', async () => {
    const c = await criarCenario();
    await c.novo('doc-novo', 1000);

    expect(await c.useCase.executar()).toBe(0);
    expect(c.fila.enfileirar).not.toHaveBeenCalled();
  });

  it('não reenfileira o que já foi enfileirado', async () => {
    const c = await criarCenario();
    await c.novo('doc-a', 120_000);
    await c.unitOfWork.processamentos.marcarEnfileirado('doc-a', new Date());

    expect(await c.useCase.executar()).toBe(0);
  });

  it('com Redis indisponível, para a rodada e mantém os itens pendentes', async () => {
    const c = await criarCenario();
    await c.novo('doc-a', 120_000);
    await c.novo('doc-b', 120_000);
    c.fila.enfileirar.mockRejectedValue(new FilaIndisponivelError());

    expect(await c.useCase.executar()).toBe(0);
    expect(c.fila.enfileirar).toHaveBeenCalledTimes(1);

    const pendentes = await c.unitOfWork.processamentos.listarPendentesDeEnfileiramento(
      new Date(Date.now() + 1000),
      10,
    );
    expect(pendentes).toHaveLength(2);
  });

  it('um erro isolado não impede os demais', async () => {
    const c = await criarCenario();
    await c.novo('doc-a', 120_000);
    await c.novo('doc-b', 120_000);
    c.fila.enfileirar.mockRejectedValueOnce(new Error('erro estranho'));

    expect(await c.useCase.executar()).toBe(1);
  });

  it('rodar duas vezes seguidas não enfileira de novo', async () => {
    const c = await criarCenario();
    await c.novo('doc-a', 120_000);

    await c.useCase.executar();
    await c.useCase.executar();

    expect(c.fila.enfileirar).toHaveBeenCalledTimes(1);
  });
});
