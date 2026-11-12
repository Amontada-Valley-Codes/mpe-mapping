import { Logger } from '@nestjs/common';

import type {
  FiltroPublicadasDesde,
  LicitacoesProvider,
} from '../../application/alertas/ports/licitacoes-provider';
import { diaCivil, paraInstante } from '../../domain/alertas/datas-alerta';
import type { LicitacaoPncp } from '../../domain/alertas/licitacao-pncp';
import { HttpClient, HttpClientInvalidResponseError } from './http-client';

// Contrato da rota GET /pncp/licitacoes do serviço de dados (conferido no /openapi.json).
// Parâmetro que a rota não declara é ignorado sem erro, por isso os nomes ficam aqui.
export const ROTA_LICITACOES_PNCP = {
  caminho: '/pncp/licitacoes',
  parametros: {
    codigoIbge: 'codigo_ibge',
    /** Dia (AAAA-MM-DD) de publicação inicial, inclusivo. */
    dataInicio: 'data_inicio',
    orgaoCnpj: 'orgao_cnpj',
    pagina: 'pagina',
    tamanho: 'tamanho',
  },
} as const;

/** Tamanho de página pedido (o padrão da rota). */
export const TAMANHO_PAGINA = 20;

/** Maior página que a rota aceita; usada na busca por órgão, que lê mais itens. */
export const TAMANHO_MAXIMO_PAGINA = 100;

/** Trava de segurança: no máximo este número de páginas por consulta. */
export const MAX_PAGINAS = 20;

/** O número de controle começa com o CNPJ do órgão: 07954480000179-1-025006/2026. */
const CNPJ_DO_NUMERO = /^(\d{14})-/;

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
        // A rota filtra pelo dia; o corte exato (hora) é feito logo abaixo.
        [parametros.dataInicio, diaCivil(desde)],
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
    // A rota não filtra por número de controle; filtra pelo CNPJ do órgão,
    // que abre o número. Então: uma busca por órgão, guardando só o que foi pedido.
    const porOrgao = new Map<string, Set<string>>();
    let foraDoFormato = 0;

    for (const numero of new Set(numerosControlePncp)) {
      const cnpj = CNPJ_DO_NUMERO.exec(numero)?.[1];

      if (!cnpj) {
        foraDoFormato += 1;
        continue;
      }

      const pedidos = porOrgao.get(cnpj) ?? new Set<string>();
      pedidos.add(numero);
      porOrgao.set(cnpj, pedidos);
    }

    if (foraDoFormato > 0) {
      this.logger.warn(
        `${foraDoFormato} número(s) de controle sem o CNPJ do órgão no início foram ignorados.`,
      );
    }

    const parametros = ROTA_LICITACOES_PNCP.parametros;
    const encontradas: LicitacaoPncp[] = [];
    let descartadas = 0;

    for (const [cnpj, faltam] of porOrgao) {
      let terminou = false;

      for (let pagina = 1; pagina <= MAX_PAGINAS; pagina += 1) {
        const resposta = await this.buscarPagina([
          [parametros.orgaoCnpj, cnpj],
          [parametros.pagina, String(pagina)],
          [parametros.tamanho, String(TAMANHO_MAXIMO_PAGINA)],
        ]);

        const { validas, descartadas: invalidas } = this.mapearLista(
          resposta.licitacoes,
        );

        descartadas += invalidas;

        for (const licitacao of validas) {
          if (faltam.delete(licitacao.numeroControlePncp)) {
            encontradas.push(licitacao);
          }
        }

        if (faltam.size === 0 || this.eUltimaPagina(resposta, pagina)) {
          terminou = true;
          break;
        }
      }

      if (!terminou) {
        this.logger.warn(
          `Limite de ${MAX_PAGINAS} páginas atingido ao buscar licitações do órgão ${cnpj}; ${faltam.size} número(s) não foram encontrados.`,
        );
      }
    }

    this.avisarDescartadas(descartadas);

    return encontradas;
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
