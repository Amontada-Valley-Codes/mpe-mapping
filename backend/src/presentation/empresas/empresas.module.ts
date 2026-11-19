import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { AuthModule } from '../auth/auth.module';
import { EmpresasController } from './empresas.controller';
import { loadEnv } from '../../config/env';
import { OpenCnpjApiProvider } from '../../infrastructure/providers/open-cnpj-api.provider';
import { FakeOpenCnpjProvider } from '../../infrastructure/providers/fake-open-cnpj.provider';
import type { OpenCnpjProvider } from '../../domain/empresas/open-cnpj.provider';
import { FetchHttpClient } from '../../infrastructure/providers/fetch-http.client';
import { RegisterCompanyUseCase } from '../../application/empresas/register-empresa.use-case';
import { ConfirmarCadastroEmpresaUseCase } from '../../application/empresas/confirmar-cadastro-empresa.use-case';
import { PrismaService } from '../../infrastructure/database/prisma/prisma.service';
import { PrismaEmpresaRepository } from '../../infrastructure/database/prisma/repositories/prisma-empresa.repository';
import { AuthGuard } from '../../infrastructure/auth/guards/auth.guard';

export const OPEN_CNPJ_PROVIDER = 'OPEN_CNPJ_PROVIDER';

@Module({
  imports: [AuthModule, ThrottlerModule.forRoot([{ ttl: 60_000, limit: 5 }])],
  controllers: [EmpresasController],
  providers: [
    AuthGuard,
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
      // OPEN_CNPJ_FAKE=true devolve "Empresa Teste LTDA" para qualquer CNPJ válido.
      useFactory: (api: OpenCnpjApiProvider): OpenCnpjProvider =>
        loadEnv().OPEN_CNPJ_FAKE ? new FakeOpenCnpjProvider() : api,
      inject: [OpenCnpjApiProvider],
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
        openCnpjProvider: OpenCnpjProvider,
      ) => new RegisterCompanyUseCase(empresaRepository, openCnpjProvider),
      inject: [PrismaEmpresaRepository, OPEN_CNPJ_PROVIDER],
    },
    {
      provide: ConfirmarCadastroEmpresaUseCase,
      useFactory: (empresaRepository: PrismaEmpresaRepository) =>
        new ConfirmarCadastroEmpresaUseCase(empresaRepository),
      inject: [PrismaEmpresaRepository],
    },
  ],
  exports: [
    OpenCnpjApiProvider,
    OPEN_CNPJ_PROVIDER,
    RegisterCompanyUseCase,
    ConfirmarCadastroEmpresaUseCase,
  ],
})
export class EmpresasModule {}
