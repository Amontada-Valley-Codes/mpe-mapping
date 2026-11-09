import { Logger } from '@nestjs/common';

import type {
  FiltroPublicadasDesde,
  LicitacoesProvider,
} from '../../application/alertas/ports/licitacoes-provider';
import { paraInstante } from '../../domain/alertas/datas-alerta';
import type { LicitacaoPncp } from '../../domain/alertas/licitacao-pncp';
import { HttpClient, HttpClientInvalidResponseError } from './http-client';

// CONTRATO ASSUMIDO da rota GET /pncp/licitacoes do serviço de dados.
// A resposta foi vista (total, pagina, tamanho, licitacoes[]), mas os nomes dos
// parâmetros de entrada ainda não foram confirmados contra a rota real:
// se algum for diferente, a correção é só nesta constante.
export const ROTA_LICITACOES_PNCP = {
  caminho: '/pncp/licitacoes',
  parametros: {
    codigoIbge: 'codigo_ibge',
    publicadoDesde: 'publicado_desde',
    numeroControle: 'numero_controle_pncp',
    pagina: 'pagina',
    tamanho: 'tamanho',
  },
} as const;

/** Tamanho de página pedido (o que a rota devolveu por padrão na amostra). */
export const TAMANHO_PAGINA = 20;

/** Trava de segurança: no máximo este número de páginas por consulta. */
export const MAX_PAGINAS = 20;

/** Quantos números de controle vão em cada consulta de `buscarPorNumeros`. */
export const NUMEROS_POR_CONSULTA = TAMANHO_PAGINA;

type PaginaBruta = {
  licitacoes: unknown[];
  total: number | null;
  tamanho: number | null;
};

export class PncpLicitacoesProvider implements LicitacoesProvider {
  private readonly logger = new Logger(PncpLicitacoesProvider.name);

  constructor(
    private readonly httpClient: HttpClient,
    private readonly baseUrl: string,
  ) {}

  async listarPublicadasDesde(
    filtro: FiltroPublicadasDesde,
  ): Promise<LicitacaoPncp[]> {
    const { codigoIbge, desde } = filtro;
    const parametros = ROTA_LICITACOES_PNCP.parametros;
    const encontradas: LicitacaoPncp[] = [];
    let descartadas = 0;
    let terminou = false;

    for (let pagina = 1; pagina <= MAX_PAGINAS; pagina += 1) {
      const resposta = await this.buscarPagina([
        [parametros.codigoIbge, codigoIbge],
        [parametros.publicadoDesde, desde.toISOString()],
        [parametros.pagina, String(pagina)],
        [parametros.tamanho, String(TAMANHO_PAGINA)],
      ]);

      const { validas, descartadas: invalidas } = this.mapearLista(
        resposta.licitacoes,
      );

      descartadas += invalidas;

      // Mesmo que a rota ignore algum filtro, só passa o que é do município e é novo.
      encontradas.push(
        ...validas.filter(
          (licitacao) =>
            licitacao.codigoIbge === codigoIbge &&
            licitacao.dataPublicacao.getTime() > desde.getTime(),
        ),
      );

      // A rota ordena da publicação mais recente para a mais antiga: ao aparecer
      // um item que não é mais novo que o corte, as páginas seguintes só têm velhos.
      const chegouAoCorte = validas.some(
        (licitacao) => licitacao.dataPublicacao.getTime() <= desde.getTime(),
      );

      if (chegouAoCorte || this.eUltimaPagina(resposta, pagina)) {
        terminou = true;
        break;
      }
    }

    if (!terminou) {
      this.logger.warn(
        `Limite de ${MAX_PAGINAS} páginas atingido ao listar licitações do município ${codigoIbge}; a lista pode estar incompleta.`,
      );
    }

    this.avisarDescartadas(descartadas);

    return this.semDuplicadas(encontradas);
  }

  async buscarPorNumeros(
    numerosControlePncp: string[],
  ): Promise<LicitacaoPncp[]> {
    const parametros = ROTA_LICITACOES_PNCP.parametros;
    const pedidos = [...new Set(numerosControlePncp)];

    if (pedidos.length === 0) {
      return [];
    }

    const pedidosSet = new Set(pedidos);
    const encontradas: LicitacaoPncp[] = [];
    let descartadas = 0;
    let devolveuNaoPedidas = false;

    for (let i = 0; i < pedidos.length; i += NUMEROS_POR_CONSULTA) {
      const lote = pedidos.slice(i, i + NUMEROS_POR_CONSULTA);

      const resposta = await this.buscarPagina([
        ...lote.map((numero): [string, string] => [
          parametros.numeroControle,
          numero,
        ]),
        [parametros.pagina, '1'],
        [parametros.tamanho, String(TAMANHO_PAGINA)],
      ]);

      const { validas, descartadas: invalidas } = this.mapearLista(
        resposta.licitacoes,
      );

      descartadas += invalidas;

      for (const licitacao of validas) {
        if (pedidosSet.has(licitacao.numeroControlePncp)) {
          encontradas.push(licitacao);
        } else {
          devolveuNaoPedidas = true;
        }
      }
    }

    if (devolveuNaoPedidas) {
      this.logger.warn(
        'A rota devolveu licitações que não foram pedidas; ela pode estar ignorando o filtro por número de controle.',
      );
    }

    this.avisarDescartadas(descartadas);

    return this.semDuplicadas(encontradas);
  }

  private async buscarPagina(
    parametros: Array<[string, string]>,
  ): Promise<PaginaBruta> {
    const consulta = new URLSearchParams();

    for (const [nome, valor] of parametros) {
      consulta.append(nome, valor);
    }

    const url = `${this.baseUrl.replace(/\/$/, '')}${ROTA_LICITACOES_PNCP.caminho}?${consulta.toString()}`;

    const { data } = await this.httpClient.get<unknown>(url);

    const corpo = comoRegistro(data);

    if (!corpo || !Array.isArray(corpo.licitacoes)) {
      throw new HttpClientInvalidResponseError();
    }

    return {
      licitacoes: corpo.licitacoes as unknown[],
      total: numero(corpo.total),
      tamanho: numero(corpo.tamanho),
    };
  }

  private eUltimaPagina(resposta: PaginaBruta, pagina: number): boolean {
    if (resposta.licitacoes.length === 0) {
      return true;
    }

    const tamanho = resposta.tamanho ?? TAMANHO_PAGINA;

    return resposta.total === null
      ? resposta.licitacoes.length < tamanho
      : pagina * tamanho >= resposta.total;
  }

  private mapearLista(itens: unknown[]): {
    validas: LicitacaoPncp[];
    descartadas: number;
  } {
    const validas: LicitacaoPncp[] = [];
    let descartadas = 0;

    for (const item of itens) {
      const licitacao = this.mapear(item);

      if (licitacao) {
        validas.push(licitacao);
      } else {
        descartadas += 1;
      }
    }

    return { validas, descartadas };
  }

  /**
   * Converte um item da rota para o formato interno. Devolve null quando falta algo
   * essencial: número de controle, município (IBGE de 7 dígitos), data de publicação,
   * ou um prazo de proposta preenchido porém ilegível (não pode virar "sem prazo",
   * senão o aviso de prazo sumiria sem ninguém perceber).
   */
  private mapear(item: unknown): LicitacaoPncp | null {
    const bruto = comoRegistro(item);

    if (!bruto) {
      return null;
    }

    const numeroControlePncp = texto(bruto.numero_controle_pncp);
    const codigoIbge = codigoMunicipio(bruto.codigo_ibge);
    const dataPublicacao = instante(bruto.data_publicacao);

    if (!numeroControlePncp || !codigoIbge || !dataPublicacao) {
      return null;
    }

    let dataEncerramentoProposta: Date | null = null;

    if (
      bruto.data_encerramento_proposta !== null &&
      bruto.data_encerramento_proposta !== undefined
    ) {
      dataEncerramentoProposta = instante(bruto.data_encerramento_proposta);

      if (!dataEncerramentoProposta) {
        return null;
      }
    }

    return {
      numeroControlePncp,
      objeto: texto(bruto.objeto) ?? 'Objeto não informado.',
      orgaoNome: texto(bruto.orgao_nome) ?? '',
      municipioNome: texto(bruto.municipio_nome) ?? '',
      uf: texto(bruto.uf) ?? '',
      codigoIbge,
      modalidadeNome: texto(bruto.modalidade_nome) ?? '',
      valorEstimado: numero(bruto.valor_estimado),
      valorHomologado: numero(bruto.valor_homologado),
      dataPublicacao,
      dataEncerramentoProposta,
      linkProcesso: texto(bruto.link_processo) ?? null,
    };
  }

  private avisarDescartadas(descartadas: number): void {
    if (descartadas > 0) {
      this.logger.warn(
        `${descartadas} licitação(ões) com dados inválidos foram descartadas.`,
      );
    }
  }

  private semDuplicadas(licitacoes: LicitacaoPncp[]): LicitacaoPncp[] {
    const porNumero = new Map<string, LicitacaoPncp>();

    for (const licitacao of licitacoes) {
      if (!porNumero.has(licitacao.numeroControlePncp)) {
        porNumero.set(licitacao.numeroControlePncp, licitacao);
      }
    }

    return [...porNumero.values()];
  }
}

function comoRegistro(valor: unknown): Record<string, unknown> | null {
  return valor && typeof valor === 'object' && !Array.isArray(valor)
    ? (valor as Record<string, unknown>)
    : null;
}

/** Texto sem espaços nas pontas, ou undefined se não for um texto preenchido. */
function texto(valor: unknown): string | undefined {
  if (typeof valor !== 'string') {
    return undefined;
  }

  const limpo = valor.trim();

  return limpo === '' ? undefined : limpo;
}

function numero(valor: unknown): number | null {
  return typeof valor === 'number' && Number.isFinite(valor) ? valor : null;
}

/** Código IBGE de 7 dígitos, vindo como texto ou número. */
function codigoMunicipio(valor: unknown): string | null {
  const digitos =
    typeof valor === 'number'
      ? String(valor)
      : texto(valor)?.replace(/\D/g, '');

  return digitos && /^\d{7}$/.test(digitos) ? digitos : null;
}

function instante(valor: unknown): Date | null {
  const dataTexto = texto(valor);

  if (!dataTexto) {
    return null;
  }

  try {
    return paraInstante(dataTexto);
  } catch {
    return null;
  }
}
