import { Inject, Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { EscopoSessao, StatusUsuario } from '../../../domain/enums';
import {
  escopoDaSessao,
  SESSAO_CADASTRO_EXPIRATION_MS,
} from '../sessao-cadastro';
import { SessaoInvalidaError } from '../../../domain/errors/sessao-invalida.error';
import type { UnitOfWork } from '../../../domain/repositories/unit-of-work';
import {
  ACCESS_TOKEN_SERVICE,
  REFRESH_TOKEN_GENERATOR,
  UNIT_OF_WORK,
} from '../auth.tokens';
import type { AccessTokenService } from '../ports/access-token-service';
import type { RefreshTokenGenerator } from '../ports/refresh-token-generator';

const REFRESH_TOKEN_EXPIRATION_MS = 7 * 24 * 60 * 60 * 1000;

export type RefreshTokenInput = {
  refreshToken: string;
};

export type RefreshTokenOutput = {
  accessToken: string;
  refreshToken: string;
};

@Injectable()
export class RefreshTokenService {
  constructor(
    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: UnitOfWork,

    @Inject(REFRESH_TOKEN_GENERATOR)
    private readonly refreshTokenGenerator: RefreshTokenGenerator,

    @Inject(ACCESS_TOKEN_SERVICE)
    private readonly accessTokenService: AccessTokenService,
  ) {}

  async executar(input: RefreshTokenInput): Promise<RefreshTokenOutput> {
    const refreshTokenHash = createHash('sha256')
      .update(input.refreshToken, 'utf8')
      .digest('hex');

    return this.unitOfWork.executar(async (repositorios) => {
      const sessao =
        await repositorios.sessoes.buscarPorRefreshTokenHash(refreshTokenHash);

      if (!sessao) {
        throw new SessaoInvalidaError('Refresh token inválido.');
      }

      if (sessao.revogadaEm) {
        throw new SessaoInvalidaError('Refresh token inválido.');
      }

      if (sessao.expiraEm <= new Date()) {
        throw new SessaoInvalidaError('Refresh token expirado.');
      }

      const usuario = await repositorios.usuarios.buscarPorId(sessao.usuarioId);

      if (!usuario) {
        throw new SessaoInvalidaError('Usuário não encontrado.');
      }

      if (
        usuario.status === StatusUsuario.INATIVO ||
        usuario.status === StatusUsuario.BLOQUEADO
      ) {
        throw new SessaoInvalidaError('Usuário não pode renovar a sessão.');
      }

      await repositorios.sessoes.revogar(sessao.id);

      const novoRefreshToken = this.refreshTokenGenerator.gerar();

      const novoRefreshTokenHash = createHash('sha256')
        .update(novoRefreshToken, 'utf8')
        .digest('hex');

      // O escopo acompanha o status do usuário: quem ainda está PENDENTE
      // continua com sessão limitada (e mais curta) ao renovar.
      const escopo = escopoDaSessao(usuario.perfil, usuario.status);
      const sessaoLimitada = escopo === EscopoSessao.CADASTRO;

      const novaExpiracao = new Date(
        Date.now() +
          (sessaoLimitada
            ? SESSAO_CADASTRO_EXPIRATION_MS
            : REFRESH_TOKEN_EXPIRATION_MS),
      );

      const novaSessao = await repositorios.sessoes.criar({
        usuarioId: usuario.id,
        refreshTokenHash: novoRefreshTokenHash,
        expiraEm: novaExpiracao,
      });

      const novoAccessToken = await this.accessTokenService.gerar({
        sub: usuario.id,
        perfil: usuario.perfil,
        sid: novaSessao.id,
        ...(sessaoLimitada ? { escopo } : {}),
      });

      return {
        accessToken: novoAccessToken,
        refreshToken: novoRefreshToken,
      };
    });
  }
}
