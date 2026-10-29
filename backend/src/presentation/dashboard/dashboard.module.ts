import { Module } from '@nestjs/common';

import { ConsultarDashboardService } from '../../application/dashboard/services/consultar-dashboard.service';

import { MpeMappingModule } from '../../infrastructure/external/mpe-mapping/mpe-mapping.module';

import { AnalisesController } from './controllers/analises.controller';
import { AtualizacaoController } from './controllers/atualizacao.controller';
import { GraficosController } from './controllers/graficos.controller';
import { MunicipiosController } from './controllers/municipios.controller';

@Module({
  imports: [
    MpeMappingModule,
  ],

  controllers: [
    MunicipiosController,
    AnalisesController,
    GraficosController,
    AtualizacaoController,
  ],

  providers: [
    ConsultarDashboardService,
  ],
})
export class DashboardModule {}