export interface PasswordHasher {
  verify(
    hash: string,
    senha: string,
  ): Promise<boolean>;
}