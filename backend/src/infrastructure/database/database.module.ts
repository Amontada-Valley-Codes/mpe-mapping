import { Global, Module } from '@nestjs/common';

import {
  ACOMPANHADA_REPOSITORY,
  ENVIO_ALERTA_REPOSITORY,
  PREFERENCIA_ALERTA_REPOSITORY,
} from '../../application/alertas/alertas.tokens';
import { PrismaService } from './prisma/prisma.service';
import { PrismaUnitOfWork } from './prisma/prisma-unit-of-work';
import { PrismaAcompanhadaRepository } from './prisma/repositories/prisma-acompanhada.repository';
import { PrismaEnvioAlertaRepository } from './prisma/repositories/prisma-envio-alerta.repository';
import { PrismaPreferenciaAlertaRepository } from './prisma/repositories/prisma-preferencia-alerta.repository';

// Os repositórios de alerta ficam fora do UnitOfWork: o job de alertas não precisa
// de transação entre eles, então entram direto por token.
@Global()
@Module({
  providers: [
    PrismaService,
    PrismaUnitOfWork,
    {
      provide: PREFERENCIA_ALERTA_REPOSITORY,
      useFactory: (prisma: PrismaService) =>
        new PrismaPreferenciaAlertaRepository(prisma),
      inject: [PrismaService],
    },
    {
      provide: ACOMPANHADA_REPOSITORY,
      useFactory: (prisma: PrismaService) =>
        new PrismaAcompanhadaRepository(prisma),
      inject: [PrismaService],
    },
    {
      provide: ENVIO_ALERTA_REPOSITORY,
      useFactory: (prisma: PrismaService) =>
        new PrismaEnvioAlertaRepository(prisma),
      inject: [PrismaService],
    },
  ],
  exports: [
    PrismaService,
    PrismaUnitOfWork,
    PREFERENCIA_ALERTA_REPOSITORY,
    ACOMPANHADA_REPOSITORY,
    ENVIO_ALERTA_REPOSITORY,
  ],
})
export class DatabaseModule {}
