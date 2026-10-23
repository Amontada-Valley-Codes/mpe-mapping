import { DadosCnpj } from './dados-cnpj';

export interface OpenCnpjProvider {
  findByCnpj(cnpj: string): Promise<DadosCnpj>;
}
