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
import type { PreferenciaAlertaRepository } from '../../domain/repositories/preferencia-alerta.repository';
import type { UnitOfWork } from '../../domain/repositories/unit-of-work';
import { AuthGuard } from '../../infrastructure/auth/guards/auth.guard';
import { AuthModule } from '../auth/auth.module';
import { AlertasController } from './alertas.controller';

// Os repositórios de alerta vêm do DatabaseModule (global), por token.
@Module({
  imports: [AuthModule], // exporta UNIT_OF_WORK e o verificador de token
  controllers: [AlertasController],
  providers: [
    AuthGuard,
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
      ) => new AtualizarPreferenciaAlertaUseCase(unitOfWork, preferencias),
      inject: [UNIT_OF_WORK, PREFERENCIA_ALERTA_REPOSITORY],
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
      ) => new AcompanharOportunidadeUseCase(unitOfWork, acompanhadas),
      inject: [UNIT_OF_WORK, ACOMPANHADA_REPOSITORY],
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
