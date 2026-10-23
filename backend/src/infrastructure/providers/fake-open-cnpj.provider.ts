import { CnpjNotFoundError } from '../../application/empresas/errors/cnpj-not-found.error';
import { DadosCnpj } from '../../domain/empresas/dados-cnpj';
import { OpenCnpjProvider } from '../../domain/empresas/open-cnpj.provider';

export class FakeOpenCnpjProvider implements OpenCnpjProvider {
  async findByCnpj(cnpj: string): Promise<DadosCnpj> {
    if (cnpj === '12345678000195') {
      throw new CnpjNotFoundError();
    }

    return {
      cnpj,
      razaoSocial: 'Empresa Teste LTDA',
      nomeFantasia: 'Empresa Teste',
      situacaoCadastral: 'Ativa',
      endereco: {
        cep: '60000000',
        logradouro: 'Rua Teste',
        numero: '100',
        bairro: 'Centro',
        municipio: 'Fortaleza',
        uf: 'CE',
      },
      socios: [{ nome: 'Sócio Teste', qualificacao: 'Sócio-Administrador' }],
      consultadoEm: new Date(),
    };
  }
}
