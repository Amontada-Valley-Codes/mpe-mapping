import { Module } from '@nestjs/common';
import { PlanosService } from '../../application/planos/planos.service';
import { PLANO_REPOSITORY } from '../../domain/repositories/plano.repository';
import { GUARD_PROVIDERS } from '../../infrastructure/auth/guard-providers';
import { PrismaPlanoRepository } from '../../infrastructure/database/prisma/repositories/prisma-plano.repository';
import { STRIPE_GATEWAY_PROVIDER } from '../../infrastructure/external/stripe/stripe.provider';
import { AdminPlanosController, PlanosController } from './planos.controller';

@Module({
  controllers: [PlanosController, AdminPlanosController],
  providers: [
    PlanosService,
    ...GUARD_PROVIDERS,
    { provide: PLANO_REPOSITORY, useClass: PrismaPlanoRepository },
    STRIPE_GATEWAY_PROVIDER,
  ],
})
export class PlanosModule {}
