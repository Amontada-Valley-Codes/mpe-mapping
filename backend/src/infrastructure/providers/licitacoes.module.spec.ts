import { afterEach, beforeEach, describe, expect, it } from '@jest/globals';
import { Test } from '@nestjs/testing';

import { LICITACOES_PROVIDER } from '../../application/alertas/alertas.tokens';
import type { LicitacoesProvider } from '../../application/alertas/ports/licitacoes-provider';
import { LicitacoesModule } from './licitacoes.module';
import { PncpLicitacoesProvider } from './pncp-licitacoes.provider';

describe('LicitacoesModule', () => {
  const original = process.env.MPE_MAPPING_API_URL;

  beforeEach(() => {
    process.env.MPE_MAPPING_API_URL = 'http://127.0.0.1:8000';
  });

  afterEach(() => {
    if (original === undefined) {
      delete process.env.MPE_MAPPING_API_URL;
    } else {
      process.env.MPE_MAPPING_API_URL = original;
    }
  });

  it('deve disponibilizar o PncpLicitacoesProvider com o token LICITACOES_PROVIDER', async () => {
    const modulo = await Test.createTestingModule({
      imports: [LicitacoesModule],
    }).compile();

    expect(modulo.get<LicitacoesProvider>(LICITACOES_PROVIDER)).toBeInstanceOf(
      PncpLicitacoesProvider,
    );
  });
});
