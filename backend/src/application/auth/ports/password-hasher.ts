export interface PasswordHasher {
  hash(senha: string): Promise<string>;
  verify(hash: string, senha: string): Promise<boolean>;
  needsRehash(hash: string): Promise<boolean>;
}
