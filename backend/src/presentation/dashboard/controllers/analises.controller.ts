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
import { ehAnalise } from '../../../infrastructure/external/mpe-mapping/rotas-dados';
import { DashboardQueryDto } from '../dto/dashboard-query.dto';

@ApiTags('Análises')
@Controller('dashboard/analise')
export class AnalisesController {
  constructor(
    private readonly dashboard: ConsultarDashboardService,
  ) {}

  @Get()
  @Version('1')
  async analise(
    @Query() query: DashboardQueryDto,
  ) {
    return {
      data: await this.dashboard.analise(query),
    };
  }

  @Get('porte')
  @Version('1')
  async porte(
    @Query() query: DashboardQueryDto,
  ) {
    return {
      data: await this.dashboard.analisePorte(query),
    };
  }

  @Get('origem')
  @Version('1')
  async origem(
    @Query() query: DashboardQueryDto,
  ) {
    return {
      data: await this.dashboard.analiseOrigem(query),
    };
  }

  @Get('origem-por-porte')
  @Version('1')
  async origemPorPorte(
    @Query() query: DashboardQueryDto,
  ) {
    return {
      data:
        await this.dashboard.analiseOrigemPorPorte(
          query,
        ),
    };
  }

  @Get('origem-municipio')
  @Version('1')
  async origemMunicipio(
    @Query() query: DashboardQueryDto,
  ) {
    return {
      data:
        await this.dashboard.analiseOrigemMunicipio(
          query,
        ),
    };
  }

  @Get('municipio')
  @Version('1')
  async municipio(
    @Query() query: DashboardQueryDto,
  ) {
    return {
      data: await this.dashboard.analiseMunicipio(query),
    };
  }

  @Get('mensal')
  @Version('1')
  async mensal(
    @Query() query: DashboardQueryDto,
  ) {
    return {
      data: await this.dashboard.analiseMensal(query),
    };
  }

  @Get('anual')
  @Version('1')
  async anual(
    @Query() query: DashboardQueryDto,
  ) {
    return {
      data: await this.dashboard.analiseAnual(query),
    };
  }

  @Get('mpe-anual')
  @Version('1')
  async mpeAnual(
    @Query() query: DashboardQueryDto,
  ) {
    return {
      data: await this.dashboard.analiseMpeAnual(query),
    };
  }

  @Get('natureza')
  @Version('1')
  async natureza(
    @Query() query: DashboardQueryDto,
  ) {
    return {
      data: await this.dashboard.analiseNatureza(query),
    };
  }

  @Get('diagnostico')
  @Version('1')
  async diagnostico(
    @Query() query: DashboardQueryDto,
  ) {
    return {
      data:
        await this.dashboard.analiseDiagnostico(query),
    };
  }

  /** Lista das análises com grupo, descrição, colunas e parâmetros aceitos. */
  @Get('catalogo')
  @Version('1')
  async catalogo() {
    return { data: await this.dashboard.catalogoAnalises() };
  }

  /** Qualquer outra análise do serviço de dados (órgão, fornecedores, prazo...). */
  @Get(':nome')
  @Version('1')
  async porNome(
    @Param('nome') nome: string,
    @Query() query: DashboardQueryDto,
  ) {
    if (!ehAnalise(nome))
      throw new NotFoundException(`A análise '${nome.slice(0, 40)}' não existe.`);
    return { data: await this.dashboard.analiseNomeada(nome, query) };
  }
}