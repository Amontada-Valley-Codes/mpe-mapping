import { CnpjNotFoundError } from '../../application/empresas/errors/cnpj-not-found.error';
import { DadosCnpjRFB } from '../../domain/empresas/dados-cnpj-rfb';
import { OpenCnpjProvider } from '../../domain/empresas/open-cnpj.provider';

export class FakeOpenCnpjProvider implements OpenCnpjProvider {
  async findByCnpj(cnpj: string): Promise<DadosCnpjRFB> {
    if (cnpj === '12345678000195') {
      throw new CnpjNotFoundError();
    }

    return {
      cnpj,
      razaoSocial: 'Empresa Teste LTDA',
      porte: 'ME',
      municipio: 'Fortaleza',
      cnaePrincipal: '6201501',
    };
  }
}
