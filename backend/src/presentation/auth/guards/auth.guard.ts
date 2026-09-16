import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import { ACCESS_TOKEN_VERIFIER } from '../../../application/auth/auth.tokens';
import type { AccessTokenVerifier } from '../../../application/auth/ports/access-token-verifier';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    @Inject(ACCESS_TOKEN_VERIFIER)
    private readonly accessTokenVerifier: AccessTokenVerifier,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<FastifyRequest>();

    const accessToken = request.cookies?.access_token;

    if (!accessToken) {
      throw new UnauthorizedException('Access token não informado.');
    }

    try {
      const payload = await this.accessTokenVerifier.verificar(accessToken);

      request.user = {
        id: payload.sub,
        perfil: payload.perfil,
      };

      return true;
    } catch {
      throw new UnauthorizedException('Access token inválido.');
    }
  }
}
