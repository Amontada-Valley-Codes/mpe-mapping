import {
  BadGatewayException,
  Injectable,
  Logger,
  NotFoundException,
  RequestTimeoutException,
  UnprocessableEntityException,
} from '@nestjs/common';

import {
  MpeMappingAnaliseQuery,
  MpeMappingAnaliseResponse,
  MpeMappingGraficoResponse,
  MpeMappingKpi,
  MpeMappingKpisResponse,
  MpeMappingMunicipiosResponse,
} from './mpe-mapping.types';
import { AnaliseDados, GraficoDados } from './rotas-dados';

type MpeMappingQuery = MpeMappingAnaliseQuery;

interface CacheEntry {
  value: unknown;
  expiresAt: number;
}

/** Padrão: guarda cada resposta por 10 minutos. 0 desliga o cache. */
const DEFAULT_CACHE_TTL_MS = 10 * 60 * 1000;

/** Padrão: no máximo 3 consultas ao serviço de dados ao mesmo tempo. */
const DEFAULT_MAX_CONCURRENCY = 3;

/** Limite de respostas guardadas, para o cache não crescer sem fim. */
const MAX_CACHE_ENTRIES = 500;

function readNumber(
  value: string | undefined,
  fallback: number,
  min: number,
): number {
  const parsed = Number(value);

  return value !== undefined &&
    value.trim() !== '' &&
    Number.isFinite(parsed) &&
    parsed >= min
    ? Math.floor(parsed)
    : fallback;
}

@Injectable()
export class MpeMappingClient {
  private readonly logger = new Logger(MpeMappingClient.name);

  private readonly baseUrl: string;
  private readonly timeoutMs: number;
  private readonly cacheTtlMs: number;
  private readonly maxConcurrency: number;

  // O serviço de dados (FastAPI) sofre com muitas consultas juntas, seja no Render,
  // seja no servidor da Amontada Valley, onde divide a máquina com o resto do Atlas.
  // Por isso o cliente: guarda respostas por um tempo (cache), junta pedidos
  // iguais que estão em andamento e limita quantas consultas saem ao mesmo tempo.
  private readonly cache = new Map<string, CacheEntry>();
  private readonly inFlight = new Map<string, Promise<unknown>>();
  private readonly waiting: Array<() => void> = [];
  private active = 0;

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
      : 60000;

    this.cacheTtlMs = readNumber(
      process.env.MPE_MAPPING_CACHE_TTL_MS,
      DEFAULT_CACHE_TTL_MS,
      0,
    );

    this.maxConcurrency = readNumber(
      process.env.MPE_MAPPING_MAX_CONCURRENCY,
      DEFAULT_MAX_CONCURRENCY,
      1,
    );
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

  async getAnaliseOrigemMunicipio(
    query: MpeMappingAnaliseQuery,
  ): Promise<MpeMappingAnaliseResponse> {
    return this.get<MpeMappingAnaliseResponse>(
      '/analise/origem-municipio',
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

  /**
   * Série mensal sem passar pelo cache: usada para descobrir se a base
   * ganhou uma competência nova (e então limpar o cache).
   */
  async getAnaliseMensalAtual(): Promise<MpeMappingAnaliseResponse> {
    return this.get<MpeMappingAnaliseResponse>('/analise/mensal', {}, true);
  }

  /** Descarta todas as respostas guardadas. Devolve quantas eram. */
  limparCache(): number {
    const quantidade = this.cache.size;
    this.cache.clear();
    return quantidade;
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

  /** Qualquer análise do catálogo (ver rotas-dados.ts). */
  async getAnaliseNomeada(
    nome: AnaliseDados,
    query: MpeMappingAnaliseQuery,
  ): Promise<MpeMappingAnaliseResponse> {
    return this.get<MpeMappingAnaliseResponse>(`/analise/${nome}`, query);
  }

  /** Qualquer gráfico do catálogo (ver rotas-dados.ts). */
  async getGraficoNomeado(
    nome: GraficoDados,
    query: MpeMappingAnaliseQuery,
  ): Promise<MpeMappingGraficoResponse> {
    return this.get<MpeMappingGraficoResponse>(`/graficos/${nome}`, query);
  }

  async getCatalogoAnalises(): Promise<unknown> {
    return this.get('/analise/catalogo');
  }

  async getCatalogoGraficos(): Promise<unknown> {
    return this.get('/graficos');
  }

  async getKpis(query: MpeMappingAnaliseQuery): Promise<MpeMappingKpisResponse> {
    return this.get<MpeMappingKpisResponse>('/kpis', query);
  }

  async getKpi(
    chave: string,
    query: MpeMappingAnaliseQuery,
  ): Promise<MpeMappingKpi> {
    return this.get<MpeMappingKpi>(`/kpis/${encodeURIComponent(chave)}`, query);
  }

  async getReferencia(
    tipo: 'naturezas' | 'portes',
  ): Promise<unknown> {
    return this.get(`/referencias/${tipo}`);
  }

  private async get<T>(
    path: string,
    query?: MpeMappingQuery,
    /** true = consulta direto o serviço, sem ler nem gravar o cache. */
    semCache = false,
  ): Promise<T> {
    const url = new URL(
      path,
      `${this.baseUrl}/`,
    );

    if (query) {
      for (const [key, value] of Object.entries(query)) {
        // Filtros repetíveis (elemento, orgao, porte) viram ?k=a&k=b.
        for (const item of Array.isArray(value) ? value : [value]) {
          if (
            item !== undefined &&
            item !== null &&
            item !== ''
          ) {
            url.searchParams.append(
              key,
              String(item),
            );
          }
        }
      }
    }

    // A URL completa (caminho + filtros) identifica a consulta.
    url.searchParams.sort();
    const key = url.toString();

    if (semCache) {
      return this.withSlot(() => this.request<T>(url, path));
    }

    const cached = this.cache.get(key);

    if (cached) {
      if (cached.expiresAt > Date.now()) {
        return cached.value as T;
      }

      this.cache.delete(key);
    }

    // Mesmo pedido já a caminho: espera a mesma resposta em vez de repetir.
    const pending = this.inFlight.get(key);

    if (pending) {
      return pending as Promise<T>;
    }

    const request = this.withSlot(() =>
      this.request<T>(url, path),
    )
      .then((value) => {
        this.remember(key, value);
        return value;
      })
      .finally(() => {
        this.inFlight.delete(key);
      });

    this.inFlight.set(key, request);

    return request;
  }

  /** Guarda só respostas de sucesso; erros nunca entram no cache. */
  private remember(key: string, value: unknown): void {
    if (this.cacheTtlMs <= 0) {
      return;
    }

    if (this.cache.size >= MAX_CACHE_ENTRIES) {
      const oldest = this.cache.keys().next().value;

      if (oldest !== undefined) {
        this.cache.delete(oldest);
      }
    }

    this.cache.set(key, {
      value,
      expiresAt: Date.now() + this.cacheTtlMs,
    });
  }

  /** Roda a tarefa respeitando o limite de consultas simultâneas. */
  private async withSlot<T>(
    task: () => Promise<T>,
  ): Promise<T> {
    if (this.active < this.maxConcurrency) {
      this.active += 1;
    } else {
      // A vaga é repassada por quem terminar (ver release()).
      await new Promise<void>((resolve) => {
        this.waiting.push(resolve);
      });
    }

    try {
      return await task();
    } finally {
      this.release();
    }
  }

  private release(): void {
    const next = this.waiting.shift();

    if (next) {
      next();
    } else {
      this.active -= 1;
    }
  }

  private async request<T>(
    url: URL,
    path: string,
  ): Promise<T> {
    // O tempo limite só conta depois que a consulta sai da fila.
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

        // 404 (recorte sem despesa) e 422 (parâmetro inválido) são respostas
        // do próprio serviço de dados, não falha dele: seguem com o mesmo status.
        if (response.status === 404 || response.status === 422) {
          const body = (await response
            .json()
            .catch(() => null)) as { detail?: unknown } | null;
          const detail =
            typeof body?.detail === 'string'
              ? body.detail
              : 'Sem dados para o filtro informado.';

          throw response.status === 404
            ? new NotFoundException(detail)
            : new UnprocessableEntityException(detail);
        }

        throw new BadGatewayException(
          'Serviço de dados temporariamente indisponível.',
        );
      }

      return (await response.json()) as T;
    } catch (error) {
      if (
        error instanceof BadGatewayException ||
        error instanceof NotFoundException ||
        error instanceof UnprocessableEntityException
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