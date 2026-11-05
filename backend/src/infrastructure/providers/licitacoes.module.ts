import { Module } from '@nestjs/common';

import { LICITACOES_PROVIDER } from '../../application/alertas/alertas.tokens';
import { loadEnv } from '../../config/env';
import { FetchHttpClient } from './fetch-http.client';
import { PncpLicitacoesProvider } from './pncp-licitacoes.provider';

// A rota de licitações fica no mesmo serviço de dados do MPE Mapping,
// então reaproveita a mesma URL e o mesmo tempo limite.
@Module({
  providers: [
    {
      provide: LICITACOES_PROVIDER,
      useFactory: () => {
        const env = loadEnv();

        return new PncpLicitacoesProvider(
          new FetchHttpClient(env.MPE_MAPPING_API_TIMEOUT_MS),
          env.MPE_MAPPING_API_URL,
        );
      },
    },
  ],
  exports: [LICITACOES_PROVIDER],
})
export class LicitacoesModule {}
