import { Injectable } from '@nestjs/common';
import { jwtVerify } from 'jose';
import type {
  AccessTokenVerifier,
  VerifiedAccessTokenPayload,
} from '../../application/auth/ports/access-token-verifier';
import { EscopoSessao, Perfil } from '../../domain/enums';

@Injectable()
export class JwtAccessTokenVerifier implements AccessTokenVerifier {
  async verificar(token: string): Promise<VerifiedAccessTokenPayload> {
    const secret = process.env.JWT_SECRET;

    if (!secret) {
      throw new Error('JWT_SECRET não configurado.');
    }

    const issuer = process.env.JWT_ISSUER;

    if (!issuer) {
      throw new Error('JWT_ISSUER não configurado.');
    }

    const audience = process.env.JWT_AUDIENCE;

    if (!audience) {
      throw new Error('JWT_AUDIENCE não configurado.');
    }

    const secretKey = new TextEncoder().encode(secret);

    const { payload } = await jwtVerify(token, secretKey, {
      algorithms: ['HS256'],
      issuer,
      audience,
    });

    if (typeof payload.sub !== 'string' || payload.sub.length === 0) {
      throw new Error('Token sem usuário válido.');
    }

    if (
      payload.perfil !== Perfil.ADMIN &&
      payload.perfil !== Perfil.GESTOR &&
      payload.perfil !== Perfil.MPE &&
      payload.perfil !== Perfil.CADASTRADO
    ) {
      throw new Error('Token sem perfil válido.');
    }

    if (typeof payload.sid !== 'string' || payload.sid.length === 0) {
      throw new Error('Token sem sessão válida.');
    }

    if (
      payload.escopo !== undefined &&
      payload.escopo !== EscopoSessao.COMPLETO &&
      payload.escopo !== EscopoSessao.CADASTRO
    ) {
      throw new Error('Token com escopo inválido.');
    }

    return {
      sub: payload.sub,
      perfil: payload.perfil,
      sid: payload.sid,
      ...(payload.escopo ? { escopo: payload.escopo } : {}),
    };
  }
}
