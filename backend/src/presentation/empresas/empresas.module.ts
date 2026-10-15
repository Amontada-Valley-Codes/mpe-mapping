import { Module } from '@nestjs/common';
import { EmpresasController } from './empresas.controller';
import { loadEnv } from '../../config/env';
import { OpenCnpjApiProvider } from '../../infrastructure/providers/open-cnpj-api.provider';
import { FetchHttpClient } from '../../infrastructure/providers/fetch-http.client';
import { RegisterCompanyUseCase } from '../../application/empresas/register-empresa.use-case';
import { PrismaService } from '../../infrastructure/database/prisma/prisma.service';
import { PrismaEmpresaRepository } from '../../infrastructure/database/prisma/repositories/prisma-empresa.repository';

export const OPEN_CNPJ_PROVIDER = 'OPEN_CNPJ_PROVIDER';

@Module({
  controllers: [EmpresasController],
  providers: [
    FetchHttpClient,
    {
      provide: OpenCnpjApiProvider,
      useFactory: (httpClient: FetchHttpClient) => {
        const env = loadEnv();

        if (!env.OPEN_CNPJ_API_URL) {
          throw new Error('A variável OPEN_CNPJ_API_URL não foi configurada.');
        }

        return new OpenCnpjApiProvider(httpClient, env.OPEN_CNPJ_API_URL);
      },
      inject: [FetchHttpClient],
    },
    {
      provide: OPEN_CNPJ_PROVIDER,
      useExisting: OpenCnpjApiProvider,
    },
    {
      provide: PrismaEmpresaRepository,
      useFactory: (prismaService: PrismaService) =>
        new PrismaEmpresaRepository(prismaService),
      inject: [PrismaService],
    },
    {
      provide: RegisterCompanyUseCase,
      useFactory: (
        empresaRepository: PrismaEmpresaRepository,
        openCnpjProvider: OpenCnpjApiProvider,
      ) => new RegisterCompanyUseCase(empresaRepository, openCnpjProvider),
      inject: [PrismaEmpresaRepository, OPEN_CNPJ_PROVIDER],
    },
  ],
  exports: [OpenCnpjApiProvider, OPEN_CNPJ_PROVIDER, RegisterCompanyUseCase],
})
export class EmpresasModule {}
