import type {
  MpeMappingAnaliseQuery,
  MpeMappingAnaliseResponse,
  MpeMappingColumnChartResponse,
  MpeMappingMunicipiosResponse,
  MpeMappingPieChartResponse,
} from '../../../infrastructure/external/mpe-mapping/mpe-mapping.types';

import type { MpeMappingClient } from '../../../infrastructure/external/mpe-mapping/mpe-mapping.client';

export class ConsultarMpeMappingService {
  constructor(
    private readonly mpeMapping: MpeMappingClient,
  ) {}

  async analise(
    input: MpeMappingAnaliseQuery,
  ): Promise<MpeMappingAnaliseResponse> {
    return this.mpeMapping.getAnalise(input);
  }

  async municipios(): Promise<MpeMappingMunicipiosResponse> {
    return this.mpeMapping.getMunicipios();
  }

  async graficosColuna(
    input: MpeMappingAnaliseQuery,
  ): Promise<MpeMappingColumnChartResponse> {
    return this.mpeMapping.getGraficosColuna(input);
  }

  async graficosPizza(
    input: MpeMappingAnaliseQuery,
  ): Promise<MpeMappingPieChartResponse> {
    return this.mpeMapping.getGraficosPizza(input);
  }
}