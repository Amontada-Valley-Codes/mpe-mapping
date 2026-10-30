import { Inject, Injectable } from '@nestjs/common';
import type { AccessTokenService } from '../ports/access-token-service';
import type { PasswordHasher } from '../ports/password-hasher';
import type { RefreshTokenGenerator } from '../ports/refresh-token-generator';
import type { UnitOfWork } from '../../../domain/repositories/unit-of-work';
import { Perfil, StatusUsuario } from '../../../domain/enums';
import { InvalidCredentialsError } from '../../../domain/errors/invalid-credentials.error';
import { EmailNaoConfirmadoError } from '../../cadastro-leve/errors/email-nao-confirmado.error';
import {
  ACCESS_TOKEN_SERVICE,
  PASSWORD_HASHER,
  REFRESH_TOKEN_GENERATOR,
  UNIT_OF_WORK,
} from '../auth.tokens';

export type LoginInput = {
  email: string;
  senha: string;
};

export type LoginOutput = {
  usuario: {
    id: string;
    perfil: string;
    status: string;
  };
  accessToken: string;
  refreshToken: string;
};

const REFRESH_TOKEN_EXPIRATION_MS = 7 * 24 * 60 * 60 * 1000;

@Injectable()
export class LoginService {
  constructor(
    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: UnitOfWork,

    @Inject(PASSWORD_HASHER)
    private readonly passwordHasher: PasswordHasher,

    @Inject(REFRESH_TOKEN_GENERATOR)
    private readonly refreshTokenGenerator: RefreshTokenGenerator,

    @Inject(ACCESS_TOKEN_SERVICE)
    private readonly accessTokenService: AccessTokenService,
  ) {}

  async executar(input: LoginInput): Promise<LoginOutput> {
    const emailNormalizado = input.email.trim().toLowerCase();

    const usuario = await this.unitOfWork.executar(async (repositorios) => {
      return repositorios.usuarios.buscarParaAutenticacao(emailNormalizado);
    });

    const senhaHash = usuario?.senhaHash ?? this.getDummyPasswordHash();

    const senhaValida = await this.passwordHasher.verify(
      senhaHash,
      input.senha,
    );

    if (!usuario || !senhaValida) {
      throw new InvalidCredentialsError();
    }

    if (
      usuario.status === StatusUsuario.INATIVO ||
      usuario.status === StatusUsuario.BLOQUEADO
    ) {
      throw new InvalidCredentialsError();
    }

    // Conta grátis só entra depois de confirmar o e-mail (double opt-in). A
    // senha já foi conferida, então avisar não revela se o e-mail existe.
    if (
      usuario.perfil === Perfil.CADASTRADO &&
      usuario.status === StatusUsuario.PENDENTE
    ) {
      throw new EmailNaoConfirmadoError();
    }

    const refreshToken = this.refreshTokenGenerator.gerar();

    const refreshTokenHash = await this.hashRefreshToken(refreshToken);

    const expiraEm = new Date(Date.now() + REFRESH_TOKEN_EXPIRATION_MS);

    const sessao = await this.unitOfWork.executar(async (repositorios) => {
      return repositorios.sessoes.criar({
        usuarioId: usuario.id,
        refreshTokenHash,
        expiraEm,
      });
    });

    const accessToken = await this.accessTokenService.gerar({
      sub: usuario.id,
      perfil: usuario.perfil,
      sid: sessao.id,
    });

    return {
      usuario: {
        id: usuario.id,
        perfil: usuario.perfil,
        status: usuario.status,
      },
      accessToken,
      refreshToken,
    };
  }

  private getDummyPasswordHash(): string {
    return '$argon2id$v=19$m=65536,p=4,t=3$pcMr0vFSelqW08hTMsgyPg$qOQ3P1RxuivqOpp/7XRzPu9ZP8InrQCxp94hw0JONXo';
  }

  private async hashRefreshToken(refreshToken: string): Promise<string> {
    const { createHash } = await import('node:crypto');

    return createHash('sha256').update(refreshToken, 'utf8').digest('hex');
  }
}
