import { Argon2PasswordHasher } from '../../src/infrastructure/auth/argon2-password-hasher';

describe('Argon2PasswordHasher', () => {
  let hasher: Argon2PasswordHasher;

  beforeEach(() => {
    hasher = new Argon2PasswordHasher();
  });

  it('deve gerar um hash usando Argon2id', async () => {
    const senha = 'senha-secreta';

    const hash = await hasher.hash(senha);

    expect(hash).toMatch(/^\$argon2id\$/);
  });

  it('não deve armazenar a senha original no hash', async () => {
    const senha = 'senha-secreta';

    const hash = await hasher.hash(senha);

    expect(hash).not.toContain(senha);
  });

  it('deve validar uma senha correta', async () => {
    const senha = 'senha-secreta';

    const hash = await hasher.hash(senha);

    const resultado = await hasher.verify(hash, senha);

    expect(resultado).toBe(true);
  });

  it('deve rejeitar uma senha incorreta', async () => {
    const senha = 'senha-secreta';

    const hash = await hasher.hash(senha);

    const resultado = await hasher.verify(hash, 'senha-incorreta');

    expect(resultado).toBe(false);
  });

  it('deve gerar hashes diferentes para a mesma senha', async () => {
    const senha = 'senha-secreta';

    const hash1 = await hasher.hash(senha);
    const hash2 = await hasher.hash(senha);

    expect(hash1).not.toBe(hash2);
  });

  it('deve indicar quando o hash não precisa ser refeito', async () => {
    const senha = 'senha-secreta';

    const hash = await hasher.hash(senha);

    const resultado = await hasher.needsRehash(hash);

    expect(resultado).toBe(false);
  });
});
