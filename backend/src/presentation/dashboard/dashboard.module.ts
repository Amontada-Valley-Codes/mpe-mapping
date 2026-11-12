import { Module } from '@nestjs/common';

import { ConsultarDashboardService } from '../../application/dashboard/services/consultar-dashboard.service';

import { MpeMappingModule } from '../../infrastructure/external/mpe-mapping/mpe-mapping.module';

import { AnalisesController } from './controllers/analises.controller';
import { AtualizacaoController } from './controllers/atualizacao.controller';
import { GraficosController } from './controllers/graficos.controller';
import { KpisController } from './controllers/kpis.controller';
import { MunicipiosController } from './controllers/municipios.controller';
import { PncpController } from './controllers/pncp.controller';
import { ReferenciasController } from './controllers/referencias.controller';

@Module({
  imports: [MpeMappingModule],

  controllers: [
    MunicipiosController,
    AnalisesController,
    GraficosController,
    AtualizacaoController,
    KpisController,
    ReferenciasController,
    PncpController,
  ],

  providers: [ConsultarDashboardService],
})
export class DashboardModule {}
