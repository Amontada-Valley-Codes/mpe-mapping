import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';

import {
  AssinaturasService,
  CONFIG_ASSINATURA,
} from '../../application/assinaturas/assinaturas.service';
import { loadEnv } from '../../config/env';
import { ASSINATURA_REPOSITORY } from '../../domain/repositories/assinatura.repository';
import { PLANO_REPOSITORY } from '../../domain/repositories/plano.repository';
import { GUARD_PROVIDERS } from '../../infrastructure/auth/guard-providers';
import { EmailModule } from '../../infrastructure/providers/email.module';
import { PrismaAssinaturaRepository } from '../../infrastructure/database/prisma/repositories/prisma-assinatura.repository';
import { PrismaPlanoRepository } from '../../infrastructure/database/prisma/repositories/prisma-plano.repository';
import { STRIPE_GATEWAY_PROVIDER } from '../../infrastructure/external/stripe/stripe.provider';
import {
  AssinaturasController,
  StripeWebhookController,
} from './assinaturas.controller';
import { RebaixamentoDeAssinaturasJob } from './rebaixamento.job';
import { AdminAssinaturasController } from './admin-assinaturas.controller';

@Module({
  imports: [ThrottlerModule.forRoot([{ ttl: 60_000, limit: 10 }]), EmailModule],
  controllers: [
    AssinaturasController,
    StripeWebhookController,
    AdminAssinaturasController,
  ],
  providers: [
    AssinaturasService,
    RebaixamentoDeAssinaturasJob,
    ...GUARD_PROVIDERS,
    { provide: ASSINATURA_REPOSITORY, useClass: PrismaAssinaturaRepository },
    { provide: PLANO_REPOSITORY, useClass: PrismaPlanoRepository },
    STRIPE_GATEWAY_PROVIDER,
    {
      provide: CONFIG_ASSINATURA,
      useFactory: () => {
        const env = loadEnv();
        return {
          urlDoSite: env.FRONTEND_ORIGINS[0],
          producao: env.NODE_ENV === 'production',
          carenciaPastDue: env.ACCESS_GRACE_PAST_DUE,
        };
      },
    },
  ],
})
export class AssinaturasModule {}
