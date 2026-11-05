import { describe, expect, it, jest } from '@jest/globals';
import { RegisterCompanyUseCase } from '../../application/empresas/register-empresa.use-case';
import { ConfirmarCadastroEmpresaUseCase } from '../../application/empresas/confirmar-cadastro-empresa.use-case';
import { EmpresasController } from './empresas.controller';

describe('EmpresasController', () => {
  it('deve consultar os dados da empresa pelo CNPJ', async () => {
    const dadosEmpresa = {
      cnpj: '12345678000195',
      razaoSocial: 'Empresa Teste LTDA',
      endereco: { municipio: 'Fortaleza' },
      consultadoEm: new Date('2026-01-01T12:00:00.000Z'),
    };

    const registerCompanyUseCase = {
      execute: jest
        .fn<(cnpj: string) => Promise<typeof dadosEmpresa>>()
        .mockResolvedValue(dadosEmpresa),
    } as unknown as RegisterCompanyUseCase;

    const confirmarCadastroEmpresaUseCase = {
      execute: jest.fn(),
    } as unknown as ConfirmarCadastroEmpresaUseCase;

    const controller = new EmpresasController(
      registerCompanyUseCase,
      confirmarCadastroEmpresaUseCase,
    );

    await expect(
      controller.consultarCnpj({
        cnpj: '12345678000195',
      }),
    ).resolves.toEqual(dadosEmpresa);

    expect(registerCompanyUseCase.execute).toHaveBeenCalledWith(
      '12345678000195',
    );

    expect(confirmarCadastroEmpresaUseCase.execute).not.toHaveBeenCalled();
  });
});
