import { Module } from '@nestjs/common';
import { ContaEmpresaService } from '../../application/conta-empresa/conta-empresa.service';
import { CONTA_EMPRESA_REPOSITORY } from '../../domain/repositories/conta-empresa.repository';
import { GUARD_PROVIDERS } from '../../infrastructure/auth/guard-providers';
import { PrismaContaEmpresaRepository } from '../../infrastructure/database/prisma/repositories/prisma-conta-empresa.repository';
import { ContaEmpresaController } from './conta-empresa.controller';

@Module({
  controllers: [ContaEmpresaController],
  providers: [
    ContaEmpresaService,
    ...GUARD_PROVIDERS,
    {
      provide: CONTA_EMPRESA_REPOSITORY,
      useClass: PrismaContaEmpresaRepository,
    },
  ],
})
export class ContaEmpresaModule {}
