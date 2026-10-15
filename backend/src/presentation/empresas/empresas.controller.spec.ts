import { describe, expect, it, jest } from '@jest/globals';
import { RegisterCompanyUseCase } from '../../application/empresas/register-empresa.use-case';
import { EmpresasController } from './empresas.controller';

describe('EmpresasController', () => {
  it('deve consultar os dados da empresa pelo CNPJ', async () => {
    const dadosEmpresa = {
      cnpj: '12345678000195',
      razaoSocial: 'Empresa Teste LTDA',
      porte: 'ME',
      municipio: 'Fortaleza',
      cnaePrincipal: '6201501',
    };

    const registerCompanyUseCase = {
      execute: jest
        .fn<(cnpj: string) => Promise<typeof dadosEmpresa>>()
        .mockResolvedValue(dadosEmpresa),
    } as unknown as RegisterCompanyUseCase;

    const controller = new EmpresasController(registerCompanyUseCase);

    await expect(
      controller.consultarCnpj({
        cnpj: '12345678000195',
      }),
    ).resolves.toEqual(dadosEmpresa);

    expect(registerCompanyUseCase.execute).toHaveBeenCalledWith(
      '12345678000195',
    );
  });
});
