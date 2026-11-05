import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';

import { UNIT_OF_WORK } from '../../application/auth/auth.tokens';
import type { AccessTokenService } from '../../application/auth/ports/access-token-service';
import type { PasswordHasher } from '../../application/auth/ports/password-hasher';
import type { RefreshTokenGenerator } from '../../application/auth/ports/refresh-token-generator';
import { ConsultarStatusCadastroMpeUseCase } from '../../application/empresas/consultar-status-cadastro-mpe.use-case';
import { ConfirmarRascunhoMpeUseCase } from '../../application/empresas/confirmar-rascunho-mpe.use-case';
import { IniciarCadastroMpeUseCase } from '../../application/empresas/iniciar-cadastro-mpe.use-case';
import { RegisterCompanyUseCase } from '../../application/empresas/register-empresa.use-case';
import type { UnitOfWork } from '../../domain/repositories/unit-of-work';
import { AuthGuard } from '../../infrastructure/auth/guards/auth.guard';
import { Argon2PasswordHasher } from '../../infrastructure/auth/argon2-password-hasher';
import { JwtAccessTokenService } from '../../infrastructure/auth/jwt-access-token.service';
import { CryptoRefreshTokenGenerator } from '../../infrastructure/auth/refresh-token-generator';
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
    AuthGuard,
    Argon2PasswordHasher,
    CryptoRefreshTokenGenerator,
    JwtAccessTokenService,
    {
      provide: ConfirmarRascunhoMpeUseCase,
      useFactory: (unitOfWork: UnitOfWork) =>
        new ConfirmarRascunhoMpeUseCase(unitOfWork),
      inject: [UNIT_OF_WORK],
    },
    {
      provide: ConsultarStatusCadastroMpeUseCase,
      useFactory: (unitOfWork: UnitOfWork) =>
        new ConsultarStatusCadastroMpeUseCase(unitOfWork),
      inject: [UNIT_OF_WORK],
    },
    {
      provide: IniciarCadastroMpeUseCase,
      useFactory: (
        unitOfWork: UnitOfWork,
        consultarCnpj: RegisterCompanyUseCase,
        passwordHasher: PasswordHasher,
        refreshTokenGenerator: RefreshTokenGenerator,
        accessTokenService: AccessTokenService,
      ) =>
        new IniciarCadastroMpeUseCase(
          unitOfWork,
          consultarCnpj,
          passwordHasher,
          refreshTokenGenerator,
          accessTokenService,
        ),
      inject: [
        UNIT_OF_WORK,
        RegisterCompanyUseCase,
        Argon2PasswordHasher,
        CryptoRefreshTokenGenerator,
        JwtAccessTokenService,
      ],
    },
  ],
})
export class MpeCadastroModule {}
