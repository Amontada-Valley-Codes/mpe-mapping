import {
  Controller,
  Get,
  Query,
  Version,
} from '@nestjs/common';

import { ConsultarMpeMappingService } from '../../../application/auth/services/consultar-mpe-mapping.service';
import { MpeMappingQueryDto } from './dto/mpe-mapping-query.dto';

@Controller('mpe-mapping')
export class MpeMappingController {
  constructor(
    private readonly consultarMpeMapping: ConsultarMpeMappingService,
  ) {}

  @Get('analise')
  @Version('1')
  async analise(
    @Query() query: MpeMappingQueryDto,
  ) {
    const data = await this.consultarMpeMapping.analise({
      municipio_codigo: query.municipio_codigo,
      ano_inicio: query.ano_inicio,
      ano_fim: query.ano_fim,
    });

    return {
      data,
    };
  }

  @Get('municipios')
  @Version('1')
  async municipios() {
    const data = await this.consultarMpeMapping.municipios();

    return {
      data,
    };
  }

  @Get('graficos/coluna')
  @Version('1')
  async graficosColuna(
    @Query() query: MpeMappingQueryDto,
  ) {
    const data = await this.consultarMpeMapping.graficosColuna({
      municipio_codigo: query.municipio_codigo,
      ano_inicio: query.ano_inicio,
      ano_fim: query.ano_fim,
    });

    return {
      data,
    };
  }

  @Get('graficos/pizza')
  @Version('1')
  async graficosPizza(
    @Query() query: MpeMappingQueryDto,
  ) {
    const data = await this.consultarMpeMapping.graficosPizza({
      municipio_codigo: query.municipio_codigo,
      ano_inicio: query.ano_inicio,
      ano_fim: query.ano_fim,
    });

    return {
      data,
    };
  }
}