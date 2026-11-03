import { describe, expect, it } from '@jest/globals';
import { Job } from 'bullmq';

import { montarJobIdDocumento } from './job-id';

describe('montarJobIdDocumento', () => {
  it('segue o formato documento:{id}:v{versao}', () => {
    expect(montarJobIdDocumento('123456', 1)).toBe('documento:123456:v1');
  });

  it('é determinístico para o mesmo documento e versão', () => {
    expect(montarJobIdDocumento('abc', 3)).toBe(montarJobIdDocumento('abc', 3));
  });

  it('versões diferentes geram ids diferentes', () => {
    expect(montarJobIdDocumento('abc', 1)).not.toBe(montarJobIdDocumento('abc', 2));
  });

  it.each([
    ['', 1],
    ['a:b', 1],
    ['abc', 0],
    ['abc', 1.5],
  ])('recusa entrada inválida (%p, %p)', (id, versao) => {
    expect(() => montarJobIdDocumento(id, versao)).toThrow();
  });

  it('é aceito pela validação real do BullMQ (que restringe o ":")', () => {
    const jobId = montarJobIdDocumento('cmabc123def', 2);

    const filaFalsa = {
      opts: {},
      toKey: (nome: string) => nome,
      keys: {},
    } as never;

    expect(
      () => new Job(filaFalsa, 'processar-documento', {}, { jobId }),
    ).not.toThrow();
  });
});
