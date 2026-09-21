import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';

import type { FastifyRequest } from 'fastify';

import {
  ACCESS_TOKEN_VERIFIER,
  UNIT_OF_WORK,
} from '../../../application/auth/auth.tokens';

import type { AccessTokenVerifier } from '../../../application/auth/ports/access-token-verifier';

import type { UnitOfWork } from '../../../domain/repositories/unit-of-work';

import { StatusUsuario, Perfil } from '../../../domain/enums';



@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    @Inject(ACCESS_TOKEN_VERIFIER)
    private readonly accessTokenVerifier: AccessTokenVerifier,

    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: UnitOfWork,
  ) { }

  async canActivate(
    context: ExecutionContext,
  ): Promise<boolean> {
    const request =
      context.switchToHttp().getRequest<FastifyRequest>();

    const accessToken = request.cookies?.access_token;

    if (!accessToken) {
      throw new UnauthorizedException(
        'Access token não informado.',
      );
    }

    try {
      const payload =
        await this.accessTokenVerifier.verificar(
          accessToken,
        );

      if (
        payload.perfil !== Perfil.ADMIN &&
        payload.perfil !== Perfil.GESTOR &&
        payload.perfil !== Perfil.MPE
      ) {
        throw new UnauthorizedException(
          'Perfil inválido.',
        );
      }

      const sessao = await this.unitOfWork.executar(
        async (repositorios) => {
          return repositorios.sessoes.buscarPorId(
            payload.sid,
          );
        },
      );

      if (!sessao) {
        throw new UnauthorizedException(
          'Sessão não encontrada.',
        );
      }

      if (sessao.expiraEm <= new Date()) {
        throw new UnauthorizedException(
          'Sessão expirada.',
        );
      }

      if (sessao.revogadaEm) {
        throw new UnauthorizedException(
          'Sessão revogada.',
        );
      }

      const usuario = await this.unitOfWork.executar(
        async (repositorios) => {
          return repositorios.usuarios.buscarPorId(
            payload.sub,
          );
        },
      );

      if (!usuario) {
        throw new UnauthorizedException(
          'Usuário não encontrado.',
        );
      }

      if (usuario.status === StatusUsuario.BLOQUEADO) {
        throw new UnauthorizedException(
          'Usuário bloqueado.',
        );
      }

      if (usuario.status === StatusUsuario.INATIVO) {
        throw new UnauthorizedException(
          'Usuário inativo.',
        );
      }

      request.user = {
        id: payload.sub,
        perfil: payload.perfil,
      };

      return true;
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        throw error;
      }

      throw new UnauthorizedException(
        'Access token inválido.',
      );
    }
  }
}