import { Module } from '@nestjs/common';
import { GATEWAY_PAGAMENTO } from '../../application/planos/gateway-pagamento';
import { PlanosService } from '../../application/planos/planos.service';
import { PLANO_REPOSITORY } from '../../domain/repositories/plano.repository';
import { GUARD_PROVIDERS } from '../../infrastructure/auth/guard-providers';
import { PrismaPlanoRepository } from '../../infrastructure/database/prisma/repositories/prisma-plano.repository';
import { MercadoPagoGateway } from '../../infrastructure/external/mercado-pago/mercado-pago.gateway';
import { AdminPlanosController, PlanosController } from './planos.controller';

@Module({
  controllers: [PlanosController, AdminPlanosController],
  providers: [
    PlanosService,
    ...GUARD_PROVIDERS,
    { provide: PLANO_REPOSITORY, useClass: PrismaPlanoRepository },
    { provide: GATEWAY_PAGAMENTO, useClass: MercadoPagoGateway },
  ],
})
export class PlanosModule {}
