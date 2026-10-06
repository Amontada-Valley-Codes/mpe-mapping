import { jest } from '@jest/globals';
import { CnpjInvalidError } from './errors/cnpj-invalid.error';
import { RegisterCompanyUseCase } from './register-company.use-case';
import { CnpjAlreadyRegisteredError } from './errors/cnpj-already-registered.error';
import { CompanyRepository } from '../../domain/companies/company.repository';

describe('RegisterCompanyUseCase', () => {
  it('deve iniciar o cadastro de uma empresa pelo CNPJ', async () => {
    const companyRepository: CompanyRepository = {
      findByCnpj: jest
        .fn<(cnpj: string) => Promise<unknown | null>>()
        .mockResolvedValue(null),
    };

    const useCase = new RegisterCompanyUseCase(companyRepository);

    await useCase.execute('12345678000195');

    expect(companyRepository.findByCnpj).toHaveBeenCalledWith('12345678000195');
  });

  it('deve rejeitar um CNPJ que já está cadastrado', async () => {
    const companyRepository: CompanyRepository = {
      findByCnpj: jest
        .fn<(cnpj: string) => Promise<unknown | null>>()
        .mockResolvedValue({
          id: 'company-1',
          cnpj: '12345678000195',
        }),
    };

    const useCase = new RegisterCompanyUseCase(companyRepository);

    await expect(useCase.execute('12345678000195')).rejects.toBeInstanceOf(
      CnpjAlreadyRegisteredError,
    );
  });

  it('deve normalizar o CNPJ antes de consultar o repositório', async () => {
    const companyRepository: CompanyRepository = {
      findByCnpj: jest
        .fn<(cnpj: string) => Promise<unknown | null>>()
        .mockResolvedValue(null),
    };

    const useCase = new RegisterCompanyUseCase(companyRepository);

    await useCase.execute('12.345.678/0001-95');

    expect(companyRepository.findByCnpj).toHaveBeenCalledWith('12345678000195');
  });

  it('deve rejeitar um CNPJ inválido', async () => {
    const companyRepository: CompanyRepository = {
      findByCnpj: jest
        .fn<(cnpj: string) => Promise<unknown | null>>()
        .mockResolvedValue(null),
    };

    const useCase = new RegisterCompanyUseCase(companyRepository);

    await expect(useCase.execute('123')).rejects.toBeInstanceOf(
      CnpjInvalidError,
    );

    expect(companyRepository.findByCnpj).not.toHaveBeenCalled();
  });

  it('deve rejeitar um CNPJ com dígitos verificadores inválidos', async () => {
    const companyRepository: CompanyRepository = {
      findByCnpj: jest
        .fn<(cnpj: string) => Promise<unknown | null>>()
        .mockResolvedValue(null),
    };

    const useCase = new RegisterCompanyUseCase(companyRepository);

    await expect(useCase.execute('12345678000100')).rejects.toBeInstanceOf(
      CnpjInvalidError,
    );

    expect(companyRepository.findByCnpj).not.toHaveBeenCalled();
  });
});
