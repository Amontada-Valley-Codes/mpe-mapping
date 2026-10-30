import {
  BadRequestException,
  Controller,
  Get,
  Param,
  Query,
  Version,
} from '@nestjs/common';

import { ApiTags } from '@nestjs/swagger';

import { ConsultarDashboardService } from '../../../application/dashboard/services/consultar-dashboard.service';
import { CHAVE_KPI } from '../../../infrastructure/external/mpe-mapping/rotas-dados';
import { DashboardQueryDto } from '../dto/dashboard-query.dto';

@ApiTags('KPIs')
@Controller('dashboard/kpis')
export class KpisController {
  constructor(private readonly dashboard: ConsultarDashboardService) {}

  /**
   * Todos os indicadores do recorte, com fórmula, numerador, denominador e a
   * cobertura cadastral (que deve aparecer junto dos números).
   */
  @Get()
  @Version('1')
  async todos(@Query() query: DashboardQueryDto) {
    return { data: await this.dashboard.kpis(query) };
  }

  /** Um indicador só, pela chave (ex.: share_financeiro_mpe). */
  @Get(':chave')
  @Version('1')
  async um(
    @Param('chave') chave: string,
    @Query() query: DashboardQueryDto,
  ) {
    if (!CHAVE_KPI.test(chave))
      throw new BadRequestException('Chave de KPI inválida.');
    return { data: await this.dashboard.kpi(chave, query) };
  }
}
