import { Injectable } from '@nestjs/common';
import { jwtVerify } from 'jose';
import type {
  AccessTokenVerifier,
  VerifiedAccessTokenPayload,
} from '../../application/auth/ports/access-token-verifier';

import { Perfil } from '../../domain/enums';

@Injectable()
export class JwtAccessTokenVerifier implements AccessTokenVerifier {
  async verificar(token: string): Promise<VerifiedAccessTokenPayload> {
    const secret = process.env.JWT_SECRET;

    if (!secret) {
      throw new Error('JWT_SECRET não configurado.');
    }

    const secretKey = new TextEncoder().encode(secret);

    const { payload } = await jwtVerify(token, secretKey, {
      algorithms: ['HS256'],
    });

    if (typeof payload.sub !== 'string' || !payload.sub) {
      throw new Error('Access token inválido.');
    }

    if (
      payload.perfil !== Perfil.ADMIN &&
      payload.perfil !== Perfil.GESTOR &&
      payload.perfil !== Perfil.MPE
    ) {
      throw new Error('Access token inválido.');
    }

    return {
      sub: payload.sub,
      perfil: payload.perfil,
    };
  }
}
