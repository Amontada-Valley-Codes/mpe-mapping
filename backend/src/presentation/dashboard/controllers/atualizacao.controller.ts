import { Controller, Get, Version } from '@nestjs/common';

import { ApiTags } from '@nestjs/swagger';

import { ConsultarDashboardService } from '../../../application/dashboard/services/consultar-dashboard.service';

@ApiTags('Análises')
@Controller('dashboard/atualizacao')
export class AtualizacaoController {
  constructor(private readonly dashboard: ConsultarDashboardService) {}

  /** Última competência carregada ("2026-08"), para o selo "dados até". */
  @Get()
  @Version('1')
  async atualizacao() {
    return {
      data: { ultimaCompetencia: await this.dashboard.ultimaCompetencia() },
    };
  }
}
