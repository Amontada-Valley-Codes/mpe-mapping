import {
  Controller,
  Get,
  NotFoundException,
  Param,
  Query,
  Version,
} from '@nestjs/common';

import { ApiTags } from '@nestjs/swagger';

import { ConsultarDashboardService } from '../../../application/dashboard/services/consultar-dashboard.service';
import {
  ehAnalisePncp,
  ehGraficoPncp,
} from '../../../infrastructure/external/mpe-mapping/rotas-dados';
import { PncpLicitacoesQueryDto, PncpQueryDto } from '../dto/pncp-query.dto';

@ApiTags('PNCP')
@Controller('dashboard/pncp')
export class PncpController {
  constructor(private readonly dashboard: ConsultarDashboardService) {}

  /** Licitações publicadas no PNCP, paginadas, das mais recentes para as mais antigas. */
  @Get('licitacoes')
  @Version('1')
  async licitacoes(@Query() query: PncpLicitacoesQueryDto) {
    return { data: await this.dashboard.pncp('licitacoes', query) };
  }

  /** Todas as análises PNCP de uma vez. */
  @Get('analise')
  @Version('1')
  async analises(@Query() query: PncpQueryDto) {
    return { data: await this.dashboard.pncp('analise', query) };
  }

  @Get('analise/:nome')
  @Version('1')
  async analise(@Param('nome') nome: string, @Query() query: PncpQueryDto) {
    if (!ehAnalisePncp(nome))
      throw new NotFoundException(
        `A análise PNCP '${nome.slice(0, 40)}' não existe.`,
      );
    return { data: await this.dashboard.pncp(`analise/${nome}`, query) };
  }

  @Get('kpis')
  @Version('1')
  async kpis(@Query() query: PncpQueryDto) {
    return { data: await this.dashboard.pncp('kpis', query) };
  }

  /** Catálogo dos gráficos PNCP. */
  @Get('graficos')
  @Version('1')
  async catalogo() {
    return { data: await this.dashboard.pncp('graficos') };
  }

  @Get('graficos/:nome')
  @Version('1')
  async grafico(@Param('nome') nome: string, @Query() query: PncpQueryDto) {
    if (!ehGraficoPncp(nome))
      throw new NotFoundException(
        `O gráfico PNCP '${nome.slice(0, 40)}' não existe.`,
      );
    return { data: await this.dashboard.pncp(`graficos/${nome}`, query) };
  }
}
