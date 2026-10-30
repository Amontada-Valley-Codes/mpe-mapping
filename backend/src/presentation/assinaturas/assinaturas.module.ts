import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';

import {
  AssinaturasService,
  CONFIG_ASSINATURA,
} from '../../application/assinaturas/assinaturas.service';
import { GATEWAY_ASSINATURA } from '../../application/assinaturas/gateway-assinatura';
import { loadEnv } from '../../config/env';
import { ASSINATURA_REPOSITORY } from '../../domain/repositories/assinatura.repository';
import { PLANO_REPOSITORY } from '../../domain/repositories/plano.repository';
import { GUARD_PROVIDERS } from '../../infrastructure/auth/guard-providers';
import { PrismaAssinaturaRepository } from '../../infrastructure/database/prisma/repositories/prisma-assinatura.repository';
import { PrismaPlanoRepository } from '../../infrastructure/database/prisma/repositories/prisma-plano.repository';
import { MercadoPagoAssinaturaGateway } from '../../infrastructure/external/mercado-pago/mercado-pago-assinatura.gateway';
import {
  AssinaturasController,
  MercadoPagoWebhookController,
} from './assinaturas.controller';
import { RebaixamentoDeAssinaturasJob } from './rebaixamento.job';

@Module({
  imports: [ThrottlerModule.forRoot([{ ttl: 60_000, limit: 10 }])],
  controllers: [AssinaturasController, MercadoPagoWebhookController],
  providers: [
    AssinaturasService,
    RebaixamentoDeAssinaturasJob,
    ...GUARD_PROVIDERS,
    { provide: ASSINATURA_REPOSITORY, useClass: PrismaAssinaturaRepository },
    { provide: PLANO_REPOSITORY, useClass: PrismaPlanoRepository },
    { provide: GATEWAY_ASSINATURA, useClass: MercadoPagoAssinaturaGateway },
    {
      provide: CONFIG_ASSINATURA,
      useFactory: () => {
        const env = loadEnv();
        return {
          urlDoSite: env.FRONTEND_ORIGINS[0],
          producao: env.NODE_ENV === 'production',
        };
      },
    },
  ],
})
export class AssinaturasModule {}
