import { describe, expect, it } from '@jest/globals';

import { loadEnv } from './env';

const segredo = (letra: string) => letra.repeat(40);

describe('loadEnv - segredos em produção', () => {
  const base = {
    MPE_MAPPING_API_URL: 'http://127.0.0.1:8000',
    NODE_ENV: 'production',
    UNSUBSCRIBE_SECRET: segredo('u'),
  };
  const completo = {
    ...base,
    JWT_SECRET: segredo('j'),
    COOKIE_SECRET: segredo('c'),
  };

  it('sobe normalmente quando os segredos vêm do ambiente', () => {
    const env = loadEnv(completo);

    expect(env.JWT_SECRET).toBe(segredo('j'));
    expect(env.COOKIE_SECRET).toBe(segredo('c'));
  });

  it.each(['JWT_SECRET', 'COOKIE_SECRET'])(
    'recusa subir sem %s, em vez de cair no padrão do código',
    (nome) => {
      const sem: Record<string, string | undefined> = { ...completo };
      delete sem[nome];

      expect(() => loadEnv(sem)).toThrow(`${nome}: obrigatória em produção`);
    },
  );

  it.each(['JWT_SECRET', 'COOKIE_SECRET'])(
    'recusa %s em branco',
    (nome) => {
      expect(() => loadEnv({ ...completo, [nome]: '   ' })).toThrow(nome);
    },
  );

  it('recusa o valor de desenvolvimento usado de propósito em produção', () => {
    expect(() =>
      loadEnv({
        ...completo,
        JWT_SECRET: 'dev-jwt-secret-change-this-123456789',
      }),
    ).toThrow('JWT_SECRET: obrigatória em produção');
  });

  it('lista todos os segredos que faltam de uma vez', () => {
    expect(() => loadEnv(base)).toThrow(/JWT_SECRET[\s\S]*COOKIE_SECRET/);
  });

  it('fora de produção continua usando os padrões de desenvolvimento', () => {
    for (const NODE_ENV of ['development', 'test']) {
      const env = loadEnv({ MPE_MAPPING_API_URL: base.MPE_MAPPING_API_URL, NODE_ENV });

      expect(env.JWT_SECRET.length).toBeGreaterThanOrEqual(32);
      expect(env.COOKIE_SECRET.length).toBeGreaterThanOrEqual(32);
    }
  });
});
