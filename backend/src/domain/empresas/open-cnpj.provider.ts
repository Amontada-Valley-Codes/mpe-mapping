import { DadosCnpjRFB } from './dados-cnpj-rfb';

export interface OpenCnpjProvider {
  findByCnpj(cnpj: string): Promise<DadosCnpjRFB>;
}
