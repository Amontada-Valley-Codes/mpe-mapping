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
import { ehGrafico } from '../../../infrastructure/external/mpe-mapping/rotas-dados';
import { DashboardQueryDto } from '../dto/dashboard-query.dto';

@ApiTags('Gráficos')
@Controller('dashboard/graficos')
export class GraficosController {
  constructor(
    private readonly dashboard: ConsultarDashboardService,
  ) {}

  @Get('valor-por-porte')
  @Version('1')
  async valorPorPorte(
    @Query() query: DashboardQueryDto,
  ) {
    return {
      data:
        await this.dashboard.graficoValorPorPorte(
          query,
        ),
    };
  }

  @Get('percentual-valor-por-porte')
  @Version('1')
  async percentualValorPorPorte(
    @Query() query: DashboardQueryDto,
  ) {
    return {
      data:
        await this.dashboard.graficoPercentualValorPorPorte(
          query,
        ),
    };
  }

  @Get('mpe-vs-demais')
  @Version('1')
  async mpeVsDemais(
    @Query() query: DashboardQueryDto,
  ) {
    return {
      data:
        await this.dashboard.graficoMpeVsDemais(
          query,
        ),
    };
  }

  @Get('empresas-por-porte')
  @Version('1')
  async empresasPorPorte(
    @Query() query: DashboardQueryDto,
  ) {
    return {
      data:
        await this.dashboard.graficoEmpresasPorPorte(
          query,
        ),
    };
  }

  @Get('percentual-empresas-por-porte')
  @Version('1')
  async percentualEmpresasPorPorte(
    @Query() query: DashboardQueryDto,
  ) {
    return {
      data:
        await this.dashboard.graficoPercentualEmpresasPorPorte(
          query,
        ),
    };
  }

  @Get('me-vs-epp')
  @Version('1')
  async meVsEpp(
    @Query() query: DashboardQueryDto,
  ) {
    return {
      data:
        await this.dashboard.graficoMeVsEpp(query),
    };
  }

  @Get('valor-medio-por-empresa')
  @Version('1')
  async valorMedioPorEmpresa(
    @Query() query: DashboardQueryDto,
  ) {
    return {
      data:
        await this.dashboard.graficoValorMedioPorEmpresa(
          query,
        ),
    };
  }

  @Get('valor-mpe-por-ano')
  @Version('1')
  async valorMpePorAno(
    @Query() query: DashboardQueryDto,
  ) {
    return {
      data:
        await this.dashboard.graficoValorMpePorAno(
          query,
        ),
    };
  }

  @Get('evolucao-share-mpe')
  @Version('1')
  async evolucaoShareMpe(
    @Query() query: DashboardQueryDto,
  ) {
    return {
      data:
        await this.dashboard.graficoEvolucaoShareMpe(
          query,
        ),
    };
  }

  @Get('evolucao-participacao-empresas-mpe')
  @Version('1')
  async evolucaoParticipacaoEmpresasMpe(
    @Query() query: DashboardQueryDto,
  ) {
    return {
      data:
        await this.dashboard.graficoEvolucaoParticipacaoEmpresasMpe(
          query,
        ),
    };
  }

  @Get('crescimento-mpe')
  @Version('1')
  async crescimentoMpe(
    @Query() query: DashboardQueryDto,
  ) {
    return {
      data:
        await this.dashboard.graficoCrescimentoMpe(
          query,
        ),
    };
  }

  @Get('valor-por-origem')
  @Version('1')
  async valorPorOrigem(
    @Query() query: DashboardQueryDto,
  ) {
    return {
      data:
        await this.dashboard.graficoValorPorOrigem(
          query,
        ),
    };
  }

  @Get('percentual-por-origem')
  @Version('1')
  async percentualPorOrigem(
    @Query() query: DashboardQueryDto,
  ) {
    return {
      data:
        await this.dashboard.graficoPercentualPorOrigem(
          query,
        ),
    };
  }

  @Get('valor-por-natureza')
  @Version('1')
  async valorPorNatureza(
    @Query() query: DashboardQueryDto,
  ) {
    return {
      data:
        await this.dashboard.graficoValorPorNatureza(
          query,
        ),
    };
  }

  @Get('percentual-por-natureza')
  @Version('1')
  async percentualPorNatureza(
    @Query() query: DashboardQueryDto,
  ) {
    return {
      data:
        await this.dashboard.graficoPercentualPorNatureza(
          query,
        ),
    };
  }

  @Get('valor-mpe-por-natureza')
  @Version('1')
  async valorMpePorNatureza(
    @Query() query: DashboardQueryDto,
  ) {
    return {
      data:
        await this.dashboard.graficoValorMpePorNatureza(
          query,
        ),
    };
  }

  /** Catálogo dos gráficos, por grupo. */
  @Get()
  @Version('1')
  async catalogo() {
    return { data: await this.dashboard.catalogoGraficos() };
  }

  /** Qualquer outro gráfico do serviço de dados (ranking de órgãos, Pareto...). */
  @Get(':nome')
  @Version('1')
  async porNome(
    @Param('nome') nome: string,
    @Query() query: DashboardQueryDto,
  ) {
    if (!ehGrafico(nome))
      throw new NotFoundException(`O gráfico '${nome.slice(0, 40)}' não existe.`);
    return { data: await this.dashboard.graficoNomeado(nome, query) };
  }
}