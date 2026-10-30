import { Controller, Get, Version } from '@nestjs/common';

import { ApiTags } from '@nestjs/swagger';

import { ConsultarDashboardService } from '../../../application/dashboard/services/consultar-dashboard.service';

/** Listas para montar os filtros (naturezas e portes). */
@ApiTags('Referências')
@Controller('dashboard/referencias')
export class ReferenciasController {
  constructor(private readonly dashboard: ConsultarDashboardService) {}

  @Get('naturezas')
  @Version('1')
  async naturezas() {
    return { data: await this.dashboard.referencia('naturezas') };
  }

  @Get('portes')
  @Version('1')
  async portes() {
    return { data: await this.dashboard.referencia('portes') };
  }
}
