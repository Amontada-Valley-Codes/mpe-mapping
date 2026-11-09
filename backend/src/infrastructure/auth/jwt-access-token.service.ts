import { Injectable } from '@nestjs/common';
import { SignJWT } from 'jose';
import type {
  AccessTokenPayload,
  AccessTokenService,
} from '../../application/auth/ports/access-token-service';

@Injectable()
export class JwtAccessTokenService implements AccessTokenService {
  async gerar(payload: AccessTokenPayload): Promise<string> {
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

    return new SignJWT({
      perfil: payload.perfil,
      sid: payload.sid,
      ...(payload.escopo ? { escopo: payload.escopo } : {}),
    })
      .setProtectedHeader({
        alg: 'HS256',
        typ: 'JWT',
      })
      .setSubject(payload.sub)
      .setIssuer(issuer)
      .setAudience(audience)
      .setIssuedAt()
      .setExpirationTime('15m')
      .sign(secretKey);
  }
}
