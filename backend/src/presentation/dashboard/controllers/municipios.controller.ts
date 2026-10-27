import {
  Controller,
  Get,
  Version,
} from '@nestjs/common';

import { ApiTags } from '@nestjs/swagger';

import { ConsultarDashboardService } from '../../../application/dashboard/services/consultar-dashboard.service';

@ApiTags('Municípios')
@Controller('dashboard/municipios')
export class MunicipiosController {
  constructor(
    private readonly dashboard: ConsultarDashboardService,
  ) {}

  @Get()
  @Version('1')
  async municipios() {
    return {
      data: await this.dashboard.municipios(),
    };
  }
}