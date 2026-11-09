process.env.OPEN_CNPJ_API_URL = 'https://api.exemplo.com';

import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { Test, TestingModule } from '@nestjs/testing';
import { UNIT_OF_WORK } from '../../application/auth/auth.tokens';
import { LoginThrottlerGuard } from '../../infrastructure/auth/guards/login-throttler.guard';
import { PrismaEmpresaRepository } from '../../infrastructure/database/prisma/repositories/prisma-empresa.repository';
import { PrismaService } from '../../infrastructure/database/prisma/prisma.service';
import { OpenCnpjApiProvider } from '../../infrastructure/providers/open-cnpj-api.provider';
import { EmpresasModule } from './empresas.module';

describe('EmpresasModule', () => {
  let module: TestingModule;

  beforeEach(async () => {
    module = await Test.createTestingModule({
      imports: [EmpresasModule],
    })
      .overrideProvider(PrismaService)
      .useValue({})
      .overrideProvider(PrismaEmpresaRepository)
      .useValue({
        buscarPorCnpj: jest.fn(),
      })
      .overrideProvider(LoginThrottlerGuard)
      .useValue({
        canActivate: jest.fn().mockReturnValue(true),
      })
      .overrideProvider(UNIT_OF_WORK)
      .useValue({
        executar: jest.fn(),
      })
      .compile();
  });

  it('deve inicializar o módulo corretamente', () => {
    expect(module).toBeDefined();
  });

  it('deve disponibilizar o OpenCnpjApiProvider', () => {
    const provider = module.get<OpenCnpjApiProvider>(OpenCnpjApiProvider);

    expect(provider).toBeInstanceOf(OpenCnpjApiProvider);
  });
});
