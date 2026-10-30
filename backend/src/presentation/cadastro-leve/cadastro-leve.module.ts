import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';

import { UNIT_OF_WORK } from '../../application/auth/auth.tokens';
import type { PasswordHasher } from '../../application/auth/ports/password-hasher';
import type { RefreshTokenGenerator } from '../../application/auth/ports/refresh-token-generator';
import { CadastrarUsuarioLeveUseCase } from '../../application/cadastro-leve/cadastrar-usuario-leve.use-case';
import { ConfirmarEmailUseCase } from '../../application/cadastro-leve/confirmar-email.use-case';
import { DescadastrarComunicacoesUseCase } from '../../application/cadastro-leve/descadastrar-comunicacoes.use-case';
import type { AssinadorDeDescadastro } from '../../application/cadastro-leve/ports/assinador-de-descadastro';
import type { EnviadorDeEmail } from '../../application/cadastro-leve/ports/enviador-de-email';
import { loadEnv } from '../../config/env';
import type { UnitOfWork } from '../../domain/repositories/unit-of-work';
import { Argon2PasswordHasher } from '../../infrastructure/auth/argon2-password-hasher';
import { HmacAssinadorDeDescadastro } from '../../infrastructure/auth/hmac-assinador-de-descadastro';
import { CryptoRefreshTokenGenerator } from '../../infrastructure/auth/refresh-token-generator';
import { LogEnviadorDeEmail } from '../../infrastructure/email/log-enviador-de-email';
import { AuthModule } from '../auth/auth.module';
import { CadastroLeveController } from './cadastro-leve.controller';

export const ENVIADOR_DE_EMAIL = Symbol('ENVIADOR_DE_EMAIL');
export const ASSINADOR_DE_DESCADASTRO = Symbol('ASSINADOR_DE_DESCADASTRO');

@Module({
  imports: [
    AuthModule, // exporta UNIT_OF_WORK
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 10 }]),
  ],
  controllers: [CadastroLeveController],
  providers: [
    Argon2PasswordHasher,
    CryptoRefreshTokenGenerator,
    {
      provide: ENVIADOR_DE_EMAIL,
      useFactory: () => {
        const env = loadEnv();
        // Os links dos e-mails apontam para o primeiro endereço do site.
        return new LogEnviadorDeEmail(
          env.FRONTEND_ORIGINS[0],
          env.NODE_ENV === 'production',
        );
      },
    },
    {
      provide: ASSINADOR_DE_DESCADASTRO,
      useFactory: () =>
        new HmacAssinadorDeDescadastro(loadEnv().UNSUBSCRIBE_SECRET),
    },
    {
      provide: CadastrarUsuarioLeveUseCase,
      useFactory: (
        unitOfWork: UnitOfWork,
        passwordHasher: PasswordHasher,
        tokenGenerator: RefreshTokenGenerator,
        enviador: EnviadorDeEmail,
      ) =>
        new CadastrarUsuarioLeveUseCase(
          unitOfWork,
          passwordHasher,
          tokenGenerator,
          enviador,
        ),
      inject: [
        UNIT_OF_WORK,
        Argon2PasswordHasher,
        CryptoRefreshTokenGenerator,
        ENVIADOR_DE_EMAIL,
      ],
    },
    {
      provide: ConfirmarEmailUseCase,
      useFactory: (unitOfWork: UnitOfWork) =>
        new ConfirmarEmailUseCase(unitOfWork),
      inject: [UNIT_OF_WORK],
    },
    {
      provide: DescadastrarComunicacoesUseCase,
      useFactory: (unitOfWork: UnitOfWork, assinador: AssinadorDeDescadastro) =>
        new DescadastrarComunicacoesUseCase(unitOfWork, assinador),
      inject: [UNIT_OF_WORK, ASSINADOR_DE_DESCADASTRO],
    },
  ],
  exports: [ASSINADOR_DE_DESCADASTRO],
})
export class CadastroLeveModule {}
