process.env.OPEN_CNPJ_API_URL = 'https://api.exemplo.com';

import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { Test, TestingModule } from '@nestjs/testing';
import { EmpresasModule } from './empresas.module';
import { OpenCnpjApiProvider } from '../../infrastructure/providers/open-cnpj-api.provider';
import { PrismaEmpresaRepository } from '../../infrastructure/database/prisma/repositories/prisma-empresa.repository';
import { PrismaService } from '../../infrastructure/database/prisma/prisma.service';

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
