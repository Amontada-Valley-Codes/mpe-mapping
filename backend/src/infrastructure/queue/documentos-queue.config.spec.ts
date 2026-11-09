import { describe, expect, it } from '@jest/globals';

import {
  NOME_FILA_DOCUMENTOS,
  opcoesPadraoDoJob,
} from './documentos-queue.config';

describe('documentos-queue.config', () => {
  it('a fila se chama "documentos"', () => {
    expect(NOME_FILA_DOCUMENTOS).toBe('documentos');
  });

  describe('opcoesPadraoDoJob (política de retentativas)', () => {
    it('usa backoff exponencial de 2 segundos', () => {
      expect(opcoesPadraoDoJob(3).backoff).toEqual({
        type: 'exponential',
        delay: 2000,
      });
    });

    it('o total de tentativas é o configurado (uma única camada de retry)', () => {
      expect(opcoesPadraoDoJob(3).attempts).toBe(3);
      expect(opcoesPadraoDoJob(5).attempts).toBe(5);
      expect(opcoesPadraoDoJob(1).attempts).toBe(1);
    });

    it('jobs concluídos saem logo, mas os falhos ficam para diagnóstico', () => {
      const opcoes = opcoesPadraoDoJob(3);

      expect(opcoes.removeOnComplete).toEqual({ age: 3600, count: 1000 });
      expect(opcoes.removeOnFail).toEqual({ age: 7 * 24 * 60 * 60 });
    });
  });
});
