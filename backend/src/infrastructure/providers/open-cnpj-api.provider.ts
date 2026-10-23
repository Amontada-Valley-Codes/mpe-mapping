import { CnpjNotFoundError } from '../../application/empresas/errors/cnpj-not-found.error';
import { DadosCnpj } from '../../domain/empresas/dados-cnpj';
import { OpenCnpjProvider } from '../../domain/empresas/open-cnpj.provider';
import {
  HttpClient,
  HttpClientError,
  HttpClientInvalidResponseError,
} from './http-client';
import {
  OpenCnpjApiResponse,
  OpenCnpjApiSocio,
} from './open-cnpj-api.response';

export class OpenCnpjApiProvider implements OpenCnpjProvider {
  constructor(
    private readonly httpClient: HttpClient,
    private readonly baseUrl: string,
    private readonly clock: () => Date = () => new Date(),
  ) {}

  async findByCnpj(cnpj: string): Promise<DadosCnpj> {
    try {
      const url = `${this.baseUrl.replace(/\/$/, '')}/${cnpj}`;

      const response = await this.httpClient.get<OpenCnpjApiResponse>(url);

      return this.mapear(response.data, cnpj);
    } catch (error: unknown) {
      if (error instanceof HttpClientError && error.status === 404) {
        throw new CnpjNotFoundError();
      }

      throw error;
    }
  }

  /**
   * Converte a resposta externa para o contrato interno do Atlas.
   * Campos obrigatórios ausentes ou incoerentes tornam a resposta inválida;
   * campos opcionais inválidos são simplesmente descartados.
   */
  private mapear(dados: unknown, cnpjConsultado: string): DadosCnpj {
    if (!dados || typeof dados !== 'object' || Array.isArray(dados)) {
      throw new HttpClientInvalidResponseError();
    }

    const bruto = dados as OpenCnpjApiResponse;

    // O CNPJ devolvido precisa ser o mesmo que foi consultado.
    const cnpjResposta = texto(bruto.cnpj)?.replace(/\D/g, '');

    if (cnpjResposta !== cnpjConsultado) {
      throw new HttpClientInvalidResponseError();
    }

    const razaoSocial = texto(bruto.razao_social);

    if (!razaoSocial) {
      throw new HttpClientInvalidResponseError();
    }

    return semUndefined({
      cnpj: cnpjResposta,
      razaoSocial,
      nomeFantasia: texto(bruto.nome_fantasia),
      situacaoCadastral: texto(bruto.situacao_cadastral),
      endereco: this.mapearEndereco(bruto),
      socios: this.mapearSocios(bruto.QSA),
      consultadoEm: this.clock(),
    });
  }

  private mapearEndereco(bruto: OpenCnpjApiResponse): DadosCnpj['endereco'] {
    const cep = texto(bruto.cep)?.replace(/\D/g, '');
    const uf = texto(bruto.uf)?.toUpperCase();

    const endereco = semUndefined({
      cep: cep?.length === 8 ? cep : undefined,
      logradouro: texto(bruto.logradouro),
      numero: texto(bruto.numero),
      bairro: texto(bruto.bairro),
      municipio: texto(bruto.municipio),
      uf: uf && /^[A-Z]{2}$/.test(uf) ? uf : undefined,
    });

    return Object.keys(endereco).length > 0 ? endereco : undefined;
  }

  private mapearSocios(qsa: unknown): DadosCnpj['socios'] {
    if (qsa === undefined || qsa === null) {
      return undefined;
    }

    if (!Array.isArray(qsa)) {
      throw new HttpClientInvalidResponseError();
    }

    const socios = qsa.flatMap((item: unknown) => {
      if (!item || typeof item !== 'object') {
        return [];
      }

      const socio = item as OpenCnpjApiSocio;
      const nome = texto(socio.nome_socio);

      if (!nome) {
        return [];
      }

      return [
        semUndefined({
          nome,
          qualificacao: texto(socio.qualificacao_socio),
        }),
      ];
    });

    return socios.length > 0 ? socios : undefined;
  }
}

/** Devolve o texto sem espaços nas pontas, ou undefined se não for um texto preenchido. */
function texto(valor: unknown): string | undefined {
  if (typeof valor !== 'string') {
    return undefined;
  }

  const limpo = valor.trim();

  return limpo === '' ? undefined : limpo;
}

/** Remove as chaves com valor undefined para que o objeto fique enxuto. */
function semUndefined<T extends object>(objeto: T): T {
  return Object.fromEntries(
    Object.entries(objeto).filter(([, valor]) => valor !== undefined),
  ) as T;
}
