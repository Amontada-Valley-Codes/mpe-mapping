import {
  BadGatewayException,
  Injectable,
  Logger,
  RequestTimeoutException,
} from '@nestjs/common';

import {
  MpeMappingAnaliseQuery,
  MpeMappingAnaliseResponse,
  MpeMappingColumnChartResponse,
  MpeMappingMunicipiosResponse,
  MpeMappingPieChartResponse,
} from './mpe-mapping.types';

type QueryValue = string | number | undefined;

interface MpeMappingQuery {
  municipio_codigo?: QueryValue;
  ano_inicio?: QueryValue;
  ano_fim?: QueryValue;
}

@Injectable()
export class MpeMappingClient {
  private readonly logger = new Logger(MpeMappingClient.name);

  private readonly baseUrl =
    process.env.MPE_MAPPING_API_URL ??
    'https://mpe-mapping.onrender.com';

  private readonly timeoutMs = Number(
    process.env.MPE_MAPPING_API_TIMEOUT_MS ?? 15000,
  );

  async getAnalise(
    query: MpeMappingAnaliseQuery,
  ): Promise<MpeMappingAnaliseResponse> {
    return this.get<MpeMappingAnaliseResponse>('/analise', query);
  }

  async getMunicipios(): Promise<MpeMappingMunicipiosResponse> {
    return this.get<MpeMappingMunicipiosResponse>('/municipios');
  }

  async getGraficosColuna(
    query: MpeMappingAnaliseQuery,
  ): Promise<MpeMappingColumnChartResponse> {
    return this.get<MpeMappingColumnChartResponse>(
      '/graficos_coluna',
      query,
    );
  }

  async getGraficosPizza(
    query: MpeMappingAnaliseQuery,
  ): Promise<MpeMappingPieChartResponse> {
    return this.get<MpeMappingPieChartResponse>(
      '/graficos_pizza',
      query,
    );
  }

  private async get<T>(
    path: string,
    query?: MpeMappingQuery,
  ): Promise<T> {
    const url = new URL(path, `${this.baseUrl}/`);

    if (query) {
      for (const [key, value] of Object.entries(query)) {
        if (value !== undefined && value !== '') {
          url.searchParams.set(key, String(value));
        }
      }
    }

    const controller = new AbortController();

    const timeout = setTimeout(() => {
      controller.abort();
    }, this.timeoutMs);

    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
        },
        signal: controller.signal,
      });

      if (!response.ok) {
        this.logger.warn(
          `MPE Mapping respondeu HTTP ${response.status} em ${path}`,
        );

        throw new BadGatewayException(
          'O serviço externo de dados de MPE está indisponível.',
        );
      }

      return (await response.json()) as T;
    } catch (error) {
      if (error instanceof BadGatewayException) {
        throw error;
      }

      if (
        error instanceof DOMException &&
        error.name === 'AbortError'
      ) {
        this.logger.warn(
          `Timeout ao consultar MPE Mapping em ${path}`,
        );

        throw new RequestTimeoutException(
          'O serviço externo de dados de MPE demorou para responder.',
        );
      }

      this.logger.error(
        `Erro ao consultar MPE Mapping em ${path}`,
      );

      throw new BadGatewayException(
        'Não foi possível consultar o serviço externo de dados de MPE.',
      );
    } finally {
      clearTimeout(timeout);
    }
  }
}