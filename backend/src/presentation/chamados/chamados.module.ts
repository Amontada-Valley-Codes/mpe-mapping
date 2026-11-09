import { Module } from '@nestjs/common';
import { ChamadosService } from '../../application/chamados/chamados.service';
import { CHAMADO_REPOSITORY } from '../../domain/repositories/chamado.repository';
import { GUARD_PROVIDERS } from '../../infrastructure/auth/guard-providers';
import { PrismaChamadoRepository } from '../../infrastructure/database/prisma/repositories/prisma-chamado.repository';
import {
  AdminChamadosController,
  ChamadosController,
} from './chamados.controller';

@Module({
  controllers: [ChamadosController, AdminChamadosController],
  providers: [
    ChamadosService,
    ...GUARD_PROVIDERS,
    { provide: CHAMADO_REPOSITORY, useClass: PrismaChamadoRepository },
  ],
})
export class ChamadosModule {}
