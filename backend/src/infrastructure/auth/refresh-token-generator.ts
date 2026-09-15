import { Injectable } from '@nestjs/common';
import { randomBytes } from 'node:crypto';

import type { RefreshTokenGenerator } from '../../application/auth/ports/refresh-token-generator';

@Injectable()
export class CryptoRefreshTokenGenerator
  implements RefreshTokenGenerator
{
  gerar(): string {
    return randomBytes(48).toString('base64url');
  }
}