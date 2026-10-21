import { jest } from '@jest/globals';
import { CnpjInvalidError } from './errors/cnpj-invalid.error';
import { RegisterCompanyUseCase } from './register-empresa.use-case';
import { CnpjAlreadyRegisteredError } from './errors/cnpj-already-registered.error';
import { EmpresaRepository } from '../../domain/repositories/empresa.repository';

describe('RegisterCompanyUseCase', () => {
  const criarOpenCnpjProvider = () => ({
    findByCnpj: jest
      .fn<
        () => Promise<{
          cnpj: string;
          razaoSocial: string;
          porte: string;
          municipio: string;
          cnaePrincipal: string;
        }>
      >()
      .mockResolvedValue({
        cnpj: '12345678000195',
        razaoSocial: 'Empresa Teste LTDA',
        porte: 'ME',
        municipio: 'Fortaleza',
        cnaePrincipal: '6201501',
      }),
  });

  const criarEmpresaRepository = (empresa: unknown | null = null) =>
    ({
      buscarPorCnpj: jest
        .fn<(cnpj: string) => Promise<never>>()
        .mockResolvedValue(empresa as never),
    }) as unknown as EmpresaRepository;

  it('deve iniciar o cadastro de uma empresa pelo CNPJ', async () => {
    const empresaRepository = criarEmpresaRepository();
    const openCnpjProvider = criarOpenCnpjProvider();

    const useCase = new RegisterCompanyUseCase(
      empresaRepository,
      openCnpjProvider,
    );

    await useCase.execute('12345678000195');

    expect(empresaRepository.buscarPorCnpj).toHaveBeenCalledWith(
      '12345678000195',
    );
  });

  it('deve rejeitar um CNPJ que já está cadastrado', async () => {
    const empresaRepository = criarEmpresaRepository({
      id: 'empresa-1',
      cnpj: '12345678000195',
    });
    const openCnpjProvider = criarOpenCnpjProvider();

    const useCase = new RegisterCompanyUseCase(
      empresaRepository,
      openCnpjProvider,
    );

    await expect(useCase.execute('12345678000195')).rejects.toBeInstanceOf(
      CnpjAlreadyRegisteredError,
    );

    expect(openCnpjProvider.findByCnpj).not.toHaveBeenCalled();
  });

  it('deve normalizar o CNPJ antes de consultar o repositório', async () => {
    const empresaRepository = criarEmpresaRepository();
    const openCnpjProvider = criarOpenCnpjProvider();

    const useCase = new RegisterCompanyUseCase(
      empresaRepository,
      openCnpjProvider,
    );

    await useCase.execute('12.345.678/0001-95');

    expect(empresaRepository.buscarPorCnpj).toHaveBeenCalledWith(
      '12345678000195',
    );
  });

  it('deve rejeitar um CNPJ inválido', async () => {
    const empresaRepository = criarEmpresaRepository();
    const openCnpjProvider = criarOpenCnpjProvider();

    const useCase = new RegisterCompanyUseCase(
      empresaRepository,
      openCnpjProvider,
    );

    await expect(useCase.execute('123')).rejects.toBeInstanceOf(
      CnpjInvalidError,
    );

    expect(empresaRepository.buscarPorCnpj).not.toHaveBeenCalled();
    expect(openCnpjProvider.findByCnpj).not.toHaveBeenCalled();
  });

  it('deve rejeitar um CNPJ com dígitos verificadores inválidos', async () => {
    const empresaRepository = criarEmpresaRepository();
    const openCnpjProvider = criarOpenCnpjProvider();

    const useCase = new RegisterCompanyUseCase(
      empresaRepository,
      openCnpjProvider,
    );

    await expect(useCase.execute('12345678000100')).rejects.toBeInstanceOf(
      CnpjInvalidError,
    );

    expect(empresaRepository.buscarPorCnpj).not.toHaveBeenCalled();
    expect(openCnpjProvider.findByCnpj).not.toHaveBeenCalled();
  });

  it('deve consultar os dados da empresa na OpenCNPJ', async () => {
    const empresaRepository = criarEmpresaRepository();
    const openCnpjProvider = criarOpenCnpjProvider();

    const useCase = new RegisterCompanyUseCase(
      empresaRepository,
      openCnpjProvider,
    );

    await useCase.execute('12.345.678/0001-95');

    expect(openCnpjProvider.findByCnpj).toHaveBeenCalledWith('12345678000195');
  });

  it('deve retornar os dados da empresa consultados na OpenCNPJ', async () => {
    const empresaRepository = criarEmpresaRepository();
    const openCnpjProvider = criarOpenCnpjProvider();

    const useCase = new RegisterCompanyUseCase(
      empresaRepository,
      openCnpjProvider,
    );

    const resultado = await useCase.execute('12345678000195');

    expect(resultado).toEqual({
      cnpj: '12345678000195',
      razaoSocial: 'Empresa Teste LTDA',
      porte: 'ME',
      municipio: 'Fortaleza',
      cnaePrincipal: '6201501',
    });
  });

  it('deve propagar erro quando a OpenCNPJ não encontra o CNPJ', async () => {
    const empresaRepository = criarEmpresaRepository();
    const openCnpjProvider = criarOpenCnpjProvider();

    openCnpjProvider.findByCnpj.mockRejectedValue(
      new Error('Erro de consulta'),
    );

    const useCase = new RegisterCompanyUseCase(
      empresaRepository,
      openCnpjProvider,
    );

    await expect(useCase.execute('12345678000195')).rejects.toThrow(
      'Erro de consulta',
    );
  });
});
