import { EmpresaRepository } from '../../domain/repositories/empresa.repository';
import { OpenCnpjProvider } from '../../domain/empresas/open-cnpj.provider';
import { DadosCnpj } from '../../domain/empresas/dados-cnpj';
import { CnpjAlreadyRegisteredError } from './errors/cnpj-already-registered.error';
import { CnpjInvalidError } from './errors/cnpj-invalid.error';
import { isValidCnpj } from '../../domain/empresas/cnpj';

export class RegisterCompanyUseCase {
  constructor(
    private readonly empresaRepository: EmpresaRepository,
    private readonly openCnpjProvider: OpenCnpjProvider,
  ) {}

  async execute(cnpj: string): Promise<DadosCnpj> {
    const normalizedCnpj = cnpj.replace(/\D/g, '');

    if (!isValidCnpj(normalizedCnpj)) {
      throw new CnpjInvalidError();
    }

    const existingCompany =
      await this.empresaRepository.buscarPorCnpj(normalizedCnpj);

    if (existingCompany) {
      throw new CnpjAlreadyRegisteredError();
    }

    return this.openCnpjProvider.findByCnpj(normalizedCnpj);
  }
}
