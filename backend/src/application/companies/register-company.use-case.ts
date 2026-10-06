import { CompanyRepository } from '../../domain/companies/company.repository';
import { CnpjAlreadyRegisteredError } from './errors/cnpj-already-registered.error';
import { CnpjInvalidError } from './errors/cnpj-invalid.error';
import { isValidCnpj } from '../../domain/companies/cnpj';

export class RegisterCompanyUseCase {
  constructor(private readonly companyRepository: CompanyRepository) {}

  async execute(cnpj: string): Promise<void> {
    const normalizedCnpj = cnpj.replace(/\D/g, '');

    if (!isValidCnpj(normalizedCnpj)) {
      throw new CnpjInvalidError();
    }

    const existingCompany =
      await this.companyRepository.findByCnpj(normalizedCnpj);

    if (existingCompany) {
      throw new CnpjAlreadyRegisteredError();
    }
  }
}
