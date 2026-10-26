import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';

import { UNIT_OF_WORK } from '../../application/auth/auth.tokens';
import type { PasswordHasher } from '../../application/auth/ports/password-hasher';
import { IniciarCadastroMpeUseCase } from '../../application/empresas/iniciar-cadastro-mpe.use-case';
import { RegisterCompanyUseCase } from '../../application/empresas/register-empresa.use-case';
import type { UnitOfWork } from '../../domain/repositories/unit-of-work';
import { Argon2PasswordHasher } from '../../infrastructure/auth/argon2-password-hasher';
import { AuthModule } from '../auth/auth.module';
import { EmpresasModule } from '../empresas/empresas.module';
import { MpeCadastroController } from './mpe-cadastro.controller';

@Module({
  imports: [
    AuthModule, // exporta UNIT_OF_WORK
    EmpresasModule, // exporta RegisterCompanyUseCase
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 5 }]),
  ],
  controllers: [MpeCadastroController],
  providers: [
    Argon2PasswordHasher,
    {
      provide: IniciarCadastroMpeUseCase,
      useFactory: (
        unitOfWork: UnitOfWork,
        consultarCnpj: RegisterCompanyUseCase,
        passwordHasher: PasswordHasher,
      ) =>
        new IniciarCadastroMpeUseCase(unitOfWork, consultarCnpj, passwordHasher),
      inject: [UNIT_OF_WORK, RegisterCompanyUseCase, Argon2PasswordHasher],
    },
  ],
})
export class MpeCadastroModule {}
