import { Module } from '@nestjs/common';

import {
  ACOMPANHADA_REPOSITORY,
  PREFERENCIA_ALERTA_REPOSITORY,
} from '../../application/alertas/alertas.tokens';
import {
  AcompanharOportunidadeUseCase,
  DeixarDeAcompanharOportunidadeUseCase,
  ListarAcompanhadasUseCase,
} from '../../application/alertas/acompanhadas.use-cases';
import {
  AtualizarPreferenciaAlertaUseCase,
  ConsultarPreferenciaAlertaUseCase,
} from '../../application/alertas/preferencia-alerta.use-cases';
import { UNIT_OF_WORK } from '../../application/auth/auth.tokens';
import type { AcompanhadaRepository } from '../../domain/repositories/acompanhada.repository';
import {
  ASSINATURA_REPOSITORY,
  type AssinaturaRepository,
} from '../../domain/repositories/assinatura.repository';
import type { PreferenciaAlertaRepository } from '../../domain/repositories/preferencia-alerta.repository';
import type { UnitOfWork } from '../../domain/repositories/unit-of-work';
import { AuthGuard } from '../../infrastructure/auth/guards/auth.guard';
import { PrismaAssinaturaRepository } from '../../infrastructure/database/prisma/repositories/prisma-assinatura.repository';
import { AuthModule } from '../auth/auth.module';
import { AlertasController } from './alertas.controller';

// Os repositórios de alerta vêm do DatabaseModule (global), por token.
@Module({
  imports: [AuthModule], // exporta UNIT_OF_WORK e o verificador de token
  controllers: [AlertasController],
  providers: [
    AuthGuard,
    { provide: ASSINATURA_REPOSITORY, useClass: PrismaAssinaturaRepository },
    {
      provide: ConsultarPreferenciaAlertaUseCase,
      useFactory: (
        unitOfWork: UnitOfWork,
        preferencias: PreferenciaAlertaRepository,
      ) => new ConsultarPreferenciaAlertaUseCase(unitOfWork, preferencias),
      inject: [UNIT_OF_WORK, PREFERENCIA_ALERTA_REPOSITORY],
    },
    {
      provide: AtualizarPreferenciaAlertaUseCase,
      useFactory: (
        unitOfWork: UnitOfWork,
        preferencias: PreferenciaAlertaRepository,
        assinaturas: AssinaturaRepository,
      ) =>
        new AtualizarPreferenciaAlertaUseCase(unitOfWork, preferencias, (id) =>
          assinaturas.temPlanoAtivo(id, 'EMPRESA'),
        ),
      inject: [
        UNIT_OF_WORK,
        PREFERENCIA_ALERTA_REPOSITORY,
        ASSINATURA_REPOSITORY,
      ],
    },
    {
      provide: ListarAcompanhadasUseCase,
      useFactory: (
        unitOfWork: UnitOfWork,
        acompanhadas: AcompanhadaRepository,
      ) => new ListarAcompanhadasUseCase(unitOfWork, acompanhadas),
      inject: [UNIT_OF_WORK, ACOMPANHADA_REPOSITORY],
    },
    {
      provide: AcompanharOportunidadeUseCase,
      useFactory: (
        unitOfWork: UnitOfWork,
        acompanhadas: AcompanhadaRepository,
        assinaturas: AssinaturaRepository,
      ) =>
        new AcompanharOportunidadeUseCase(unitOfWork, acompanhadas, (id) =>
          assinaturas.temPlanoAtivo(id, 'EMPRESA'),
        ),
      inject: [UNIT_OF_WORK, ACOMPANHADA_REPOSITORY, ASSINATURA_REPOSITORY],
    },
    {
      provide: DeixarDeAcompanharOportunidadeUseCase,
      useFactory: (
        unitOfWork: UnitOfWork,
        acompanhadas: AcompanhadaRepository,
      ) => new DeixarDeAcompanharOportunidadeUseCase(unitOfWork, acompanhadas),
      inject: [UNIT_OF_WORK, ACOMPANHADA_REPOSITORY],
    },
  ],
})
export class AlertasModule {}
