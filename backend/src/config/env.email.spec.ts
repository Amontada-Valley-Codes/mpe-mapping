import { describe, expect, it } from '@jest/globals';

import { loadEnv } from './env';

describe('loadEnv - e-mail (Brevo)', () => {
  const base = { MPE_MAPPING_API_URL: 'http://127.0.0.1:8000' };

  it('deve aceitar a configuração sem as variáveis de e-mail', () => {
    const env = loadEnv(base);

    expect(env.BREVO_API_KEY).toBeUndefined();
    expect(env.EMAIL_FROM).toBeUndefined();
  });

  it('deve ler a chave e o remetente quando informados', () => {
    const env = loadEnv({
      ...base,
      BREVO_API_KEY: 'xkeysib-chave-de-teste',
      EMAIL_FROM: 'Atlas <alertas@atlas.com.br>',
    });

    expect(env.BREVO_API_KEY).toBe('xkeysib-chave-de-teste');
    expect(env.EMAIL_FROM).toBe('Atlas <alertas@atlas.com.br>');
  });

  it.each(['BREVO_API_KEY', 'EMAIL_FROM'])('deve rejeitar %s vazia', (nome) => {
    expect(() => loadEnv({ ...base, [nome]: '' })).toThrow(nome);
  });
});
