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
import { ACCESS_TOKEN_VERIFIER } from '../../application/auth/auth.tokens';
import {
  ACCESS_TOKEN_SERVICE,
  PASSWORD_HASHER,
  REFRESH_TOKEN_GENERATOR,
  UNIT_OF_WORK,
} from '../../application/auth/auth.tokens';

@Module({
  controllers: [AuthController],

  providers: [
    LoginService,
    LogoutService,
    RefreshTokenService,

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
  ],
})
export class AuthModule {}
