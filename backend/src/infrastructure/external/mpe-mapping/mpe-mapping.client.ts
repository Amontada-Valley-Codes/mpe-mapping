import {
  BadGatewayException,
  Injectable,
  Logger,
  RequestTimeoutException,
} from '@nestjs/common';

import {
  MpeMappingAnaliseQuery,
  MpeMappingAnaliseResponse,
  MpeMappingGraficoResponse,
  MpeMappingMunicipiosResponse,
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

  private readonly baseUrl: string;
  private readonly timeoutMs: number;

  constructor() {
    const baseUrl = process.env.MPE_MAPPING_API_URL;
    const timeout = process.env.MPE_MAPPING_API_TIMEOUT_MS;

    if (!baseUrl) {
      throw new Error(
        'MPE_MAPPING_API_URL não foi configurada.',
      );
    }

    this.baseUrl = baseUrl;

    this.timeoutMs = timeout
      ? Number(timeout)
      : 15000;
  }

  async getMunicipios(): Promise<MpeMappingMunicipiosResponse> {
    return this.get<MpeMappingMunicipiosResponse>(
      '/municipios',
    );
  }

  async getAnalise(
    query: MpeMappingAnaliseQuery,
  ): Promise<MpeMappingAnaliseResponse> {
    return this.get<MpeMappingAnaliseResponse>(
      '/analise',
      query,
    );
  }

  async getAnalisePorte(
    query: MpeMappingAnaliseQuery,
  ): Promise<MpeMappingAnaliseResponse> {
    return this.get<MpeMappingAnaliseResponse>(
      '/analise/porte',
      query,
    );
  }

  async getAnaliseOrigem(
    query: MpeMappingAnaliseQuery,
  ): Promise<MpeMappingAnaliseResponse> {
    return this.get<MpeMappingAnaliseResponse>(
      '/analise/origem',
      query,
    );
  }

  async getAnaliseOrigemPorPorte(
    query: MpeMappingAnaliseQuery,
  ): Promise<MpeMappingAnaliseResponse> {
    return this.get<MpeMappingAnaliseResponse>(
      '/analise/origem-por-porte',
      query,
    );
  }

  async getAnaliseMunicipio(
    query: MpeMappingAnaliseQuery,
  ): Promise<MpeMappingAnaliseResponse> {
    return this.get<MpeMappingAnaliseResponse>(
      '/analise/municipio',
      query,
    );
  }

  async getAnaliseMensal(
    query: MpeMappingAnaliseQuery,
  ): Promise<MpeMappingAnaliseResponse> {
    return this.get<MpeMappingAnaliseResponse>(
      '/analise/mensal',
      query,
    );
  }

  async getAnaliseAnual(
    query: MpeMappingAnaliseQuery,
  ): Promise<MpeMappingAnaliseResponse> {
    return this.get<MpeMappingAnaliseResponse>(
      '/analise/anual',
      query,
    );
  }

  async getAnaliseMpeAnual(
    query: MpeMappingAnaliseQuery,
  ): Promise<MpeMappingAnaliseResponse> {
    return this.get<MpeMappingAnaliseResponse>(
      '/analise/mpe-anual',
      query,
    );
  }

  async getAnaliseNatureza(
    query: MpeMappingAnaliseQuery,
  ): Promise<MpeMappingAnaliseResponse> {
    return this.get<MpeMappingAnaliseResponse>(
      '/analise/natureza',
      query,
    );
  }

  async getAnaliseDiagnostico(
    query: MpeMappingAnaliseQuery,
  ): Promise<MpeMappingAnaliseResponse> {
    return this.get<MpeMappingAnaliseResponse>(
      '/analise/diagnostico',
      query,
    );
  }

  async getGraficoValorPorPorte(
    query: MpeMappingAnaliseQuery,
  ): Promise<MpeMappingGraficoResponse> {
    return this.get<MpeMappingGraficoResponse>(
      '/graficos/valor-por-porte',
      query,
    );
  }

  async getGraficoPercentualValorPorPorte(
    query: MpeMappingAnaliseQuery,
  ): Promise<MpeMappingGraficoResponse> {
    return this.get<MpeMappingGraficoResponse>(
      '/graficos/percentual-valor-por-porte',
      query,
    );
  }

  async getGraficoMpeVsDemais(
    query: MpeMappingAnaliseQuery,
  ): Promise<MpeMappingGraficoResponse> {
    return this.get<MpeMappingGraficoResponse>(
      '/graficos/mpe-vs-demais',
      query,
    );
  }

  async getGraficoEmpresasPorPorte(
    query: MpeMappingAnaliseQuery,
  ): Promise<MpeMappingGraficoResponse> {
    return this.get<MpeMappingGraficoResponse>(
      '/graficos/empresas-por-porte',
      query,
    );
  }

  async getGraficoPercentualEmpresasPorPorte(
    query: MpeMappingAnaliseQuery,
  ): Promise<MpeMappingGraficoResponse> {
    return this.get<MpeMappingGraficoResponse>(
      '/graficos/percentual-empresas-por-porte',
      query,
    );
  }

  async getGraficoMeVsEpp(
    query: MpeMappingAnaliseQuery,
  ): Promise<MpeMappingGraficoResponse> {
    return this.get<MpeMappingGraficoResponse>(
      '/graficos/me-vs-epp',
      query,
    );
  }

  async getGraficoValorMedioPorEmpresa(
    query: MpeMappingAnaliseQuery,
  ): Promise<MpeMappingGraficoResponse> {
    return this.get<MpeMappingGraficoResponse>(
      '/graficos/valor-medio-por-empresa',
      query,
    );
  }

  async getGraficoValorMpePorAno(
    query: MpeMappingAnaliseQuery,
  ): Promise<MpeMappingGraficoResponse> {
    return this.get<MpeMappingGraficoResponse>(
      '/graficos/valor-mpe-por-ano',
      query,
    );
  }

  async getGraficoEvolucaoShareMpe(
    query: MpeMappingAnaliseQuery,
  ): Promise<MpeMappingGraficoResponse> {
    return this.get<MpeMappingGraficoResponse>(
      '/graficos/evolucao-share-mpe',
      query,
    );
  }

  async getGraficoEvolucaoParticipacaoEmpresasMpe(
    query: MpeMappingAnaliseQuery,
  ): Promise<MpeMappingGraficoResponse> {
    return this.get<MpeMappingGraficoResponse>(
      '/graficos/evolucao-participacao-empresas-mpe',
      query,
    );
  }

  async getGraficoCrescimentoMpe(
    query: MpeMappingAnaliseQuery,
  ): Promise<MpeMappingGraficoResponse> {
    return this.get<MpeMappingGraficoResponse>(
      '/graficos/crescimento-mpe',
      query,
    );
  }

  async getGraficoValorPorOrigem(
    query: MpeMappingAnaliseQuery,
  ): Promise<MpeMappingGraficoResponse> {
    return this.get<MpeMappingGraficoResponse>(
      '/graficos/valor-por-origem',
      query,
    );
  }

  async getGraficoPercentualPorOrigem(
    query: MpeMappingAnaliseQuery,
  ): Promise<MpeMappingGraficoResponse> {
    return this.get<MpeMappingGraficoResponse>(
      '/graficos/percentual-por-origem',
      query,
    );
  }

  async getGraficoValorPorNatureza(
    query: MpeMappingAnaliseQuery,
  ): Promise<MpeMappingGraficoResponse> {
    return this.get<MpeMappingGraficoResponse>(
      '/graficos/valor-por-natureza',
      query,
    );
  }

  async getGraficoPercentualPorNatureza(
    query: MpeMappingAnaliseQuery,
  ): Promise<MpeMappingGraficoResponse> {
    return this.get<MpeMappingGraficoResponse>(
      '/graficos/percentual-por-natureza',
      query,
    );
  }

  async getGraficoValorMpePorNatureza(
    query: MpeMappingAnaliseQuery,
  ): Promise<MpeMappingGraficoResponse> {
    return this.get<MpeMappingGraficoResponse>(
      '/graficos/valor-mpe-por-natureza',
      query,
    );
  }

  private async get<T>(
    path: string,
    query?: MpeMappingQuery,
  ): Promise<T> {
    const url = new URL(
      path,
      `${this.baseUrl}/`,
    );

    if (query) {
      for (const [key, value] of Object.entries(query)) {
        if (
          value !== undefined &&
          value !== ''
        ) {
          url.searchParams.set(
            key,
            String(value),
          );
        }
      }
    }

    const controller = new AbortController();

    const timeout = setTimeout(
      () => controller.abort(),
      this.timeoutMs,
    );

    try {
      const response = await fetch(
        url,
        {
          method: 'GET',

          headers: {
            Accept: 'application/json',
          },

          signal: controller.signal,
        },
      );

      if (!response.ok) {
        this.logger.warn(
          `Serviço MPE respondeu HTTP ${response.status} em ${path}`,
        );

        throw new BadGatewayException(
          'Serviço de dados temporariamente indisponível.',
        );
      }

      return (await response.json()) as T;
    } catch (error) {
      if (
        error instanceof
        BadGatewayException
      ) {
        throw error;
      }

      if (
        error instanceof DOMException &&
        error.name === 'AbortError'
      ) {
        this.logger.warn(
          `Timeout ao consultar serviço de dados em ${path}`,
        );

        throw new RequestTimeoutException(
          'O serviço de dados demorou para responder.',
        );
      }

      this.logger.error(
        `Erro ao consultar serviço externo em ${path}`,
      );

      throw new BadGatewayException(
        'Não foi possível consultar o serviço de dados.',
      );
    } finally {
      clearTimeout(timeout);
    }
  }
}