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

    const secretKey = new TextEncoder().encode(secret);

    return new SignJWT({
      perfil: payload.perfil,
      sid: payload.sid,
    })
      .setProtectedHeader({
        alg: 'HS256',
        typ: 'JWT',
      })
      .setSubject(payload.sub)
      .setIssuedAt()
      .setExpirationTime('15m')
      .sign(secretKey);
  }
}
