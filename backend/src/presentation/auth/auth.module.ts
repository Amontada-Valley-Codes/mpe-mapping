import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller';
import { LoginService } from '../../application/auth/services/login.service';
import { LogoutService } from '../../application/auth/services/logout.service';
import { RefreshTokenService } from '../../application/auth/services/refresh-token.service';
import { PrismaUnitOfWork } from '../../infrastructure/database/prisma/prisma-unit-of-work';
import { Argon2PasswordHasher } from '../../infrastructure/auth/argon2-password-hasher';
import { CryptoRefreshTokenGenerator } from '../../infrastructure/auth/refresh-token-generator';
import { JwtAccessTokenService } from '../../infrastructure/auth/jwt-access-token.service';
import { JwtAccessTokenVerifier } from '../../infrastructure/auth/jwt-access-token-verifier';
import {
  ACCESS_TOKEN_SERVICE,
  ACCESS_TOKEN_VERIFIER,
  DOCUMENTO_OWNERSHIP_READER,
  EMPRESA_OWNERSHIP_READER,
  PASSWORD_HASHER,
  REFRESH_TOKEN_GENERATOR,
  UNIT_OF_WORK,
} from '../../application/auth/auth.tokens';
import { ThrottlerModule } from '@nestjs/throttler';
import { PrismaModule } from '../../infrastructure/database/prisma/prisma.module';
import { EmpresaOwnershipReader } from '../../infrastructure/auth/ownership/empresa-ownership-reader';
import { OWNERSHIP_READER } from '../../application/auth/auth.tokens';
import { DocumentoOwnershipReader } from '../../infrastructure/auth/ownership/documento-ownership-reader';
import { OwnershipGuard } from '../../infrastructure/auth/guards/ownership.guard';
import { AuthGuard } from '../../infrastructure/auth/guards/auth.guard';
import { LoginThrottlerGuard } from '../../infrastructure/auth/guards/login-throttler.guard';
import { RedefinicaoSenhaService } from '../../application/auth/services/redefinicao-senha.service';
import { HmacAssinadorDeRedefinicaoSenha } from '../../infrastructure/auth/hmac-assinador-de-redefinicao-senha';
import { EMAIL_SENDER } from '../../application/alertas/alertas.tokens';
import type { EmailSender } from '../../application/alertas/ports/email-sender';
import type { PasswordHasher } from '../../application/auth/ports/password-hasher';
import type { UnitOfWork } from '../../domain/repositories/unit-of-work';
import { loadEnv } from '../../config/env';
import { EmailModule } from '../../infrastructure/providers/email.module';
import { RedefinicaoSenhaController } from './redefinicao-senha.controller';

@Module({
  imports: [
    PrismaModule,
    EmailModule,
    ThrottlerModule.forRoot([
      {
        ttl: 60_000,
        limit: 5,
      },
    ]),
  ],

  controllers: [AuthController, RedefinicaoSenhaController],

  // Os readers de propriedade são exportados para que outros módulos usem o
  // OwnershipGuard (ex.: consulta de processamento de documentos).
  exports: [
    UNIT_OF_WORK,
    ACCESS_TOKEN_VERIFIER,
    EMPRESA_OWNERSHIP_READER,
    DOCUMENTO_OWNERSHIP_READER,
  ],

  providers: [
    LoginService,
    LogoutService,
    RefreshTokenService,
    EmpresaOwnershipReader,
    DocumentoOwnershipReader,
    OwnershipGuard,
    LoginThrottlerGuard,
    AuthGuard,

    {
      provide: RedefinicaoSenhaService,
      useFactory: (
        unitOfWork: UnitOfWork,
        passwordHasher: PasswordHasher,
        emailSender: EmailSender,
      ) => {
        const env = loadEnv();

        return new RedefinicaoSenhaService(
          unitOfWork,
          passwordHasher,
          new HmacAssinadorDeRedefinicaoSenha(env.JWT_SECRET),
          emailSender,
          env.FRONTEND_ORIGINS[0],
        );
      },
      inject: [UNIT_OF_WORK, PASSWORD_HASHER, EMAIL_SENDER],
    },

    {
      provide: UNIT_OF_WORK,
      useExisting: PrismaUnitOfWork,
    },

    {
      provide: PASSWORD_HASHER,
      useClass: Argon2PasswordHasher,
    },

    {
      provide: REFRESH_TOKEN_GENERATOR,
      useClass: CryptoRefreshTokenGenerator,
    },

    {
      provide: ACCESS_TOKEN_SERVICE,
      useClass: JwtAccessTokenService,
    },

    {
      provide: ACCESS_TOKEN_VERIFIER,
      useClass: JwtAccessTokenVerifier,
    },

    {
      provide: OWNERSHIP_READER,
      useClass: EmpresaOwnershipReader,
    },

    {
      provide: EMPRESA_OWNERSHIP_READER,
      useClass: EmpresaOwnershipReader,
    },

    {
      provide: DOCUMENTO_OWNERSHIP_READER,
      useClass: DocumentoOwnershipReader,
    },
  ],
})
export class AuthModule {}
