import { Injectable } from '@nestjs/common';
import argon2 from 'argon2';
import type { PasswordHasher } from '../../application/auth/ports/password-hasher';

@Injectable()
export class Argon2PasswordHasher implements PasswordHasher {
  async hash(senha: string): Promise<string> {
    return argon2.hash(senha, {
      type: argon2.argon2id,
    });
  }

  async verify(hash: string, senha: string): Promise<boolean> {
    return argon2.verify(hash, senha);
  }

  async needsRehash(hash: string): Promise<boolean> {
    return argon2.needsRehash(hash);
  }
}
