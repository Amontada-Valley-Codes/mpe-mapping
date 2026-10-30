import { describe, expect, it } from '@jest/globals';

import {
  criarOpcoesRedis,
  descreverErroRedis,
  estrategiaDeReconexao,
  RedisUrlInvalidaError,
} from './redis.config';

describe('redis.config', () => {
  it('deve montar as opções a partir da REDIS_URL', () => {
    const opcoes = criarOpcoesRedis(
      'redis://usuario:s%40nha@redis.local:6380/2',
      'api',
    );

    expect(opcoes).toEqual(
      expect.objectContaining({
        host: 'redis.local',
        port: 6380,
        username: 'usuario',
        password: 's@nha',
        db: 2,
        connectionName: 'atlas-api',
      }),
    );
  });

  it('deve usar a porta e o banco padrão quando omitidos', () => {
    expect(criarOpcoesRedis('redis://localhost', 'api')).toEqual(
      expect.objectContaining({ host: 'localhost', port: 6379, db: 0 }),
    );
  });

  it('deve habilitar TLS para rediss://', () => {
    expect(criarOpcoesRedis('rediss://redis.local', 'api')).toEqual(
      expect.objectContaining({ tls: {} }),
    );
  });

  it('o worker precisa de maxRetriesPerRequest nulo (exigência do BullMQ)', () => {
    const opcoes = criarOpcoesRedis('redis://localhost', 'worker');

    expect(opcoes).toEqual(
      expect.objectContaining({ maxRetriesPerRequest: null }),
    );
    expect(opcoes).not.toHaveProperty('enableOfflineQueue');
  });

  it('a API falha rápido quando o Redis está indisponível', () => {
    expect(criarOpcoesRedis('redis://localhost', 'api')).toEqual(
      expect.objectContaining({
        enableOfflineQueue: false,
        maxRetriesPerRequest: 1,
      }),
    );
  });

  it('deve rejeitar URL inválida sem vazar o valor informado', () => {
    for (const url of ['nao-e-url', 'http://localhost', 'redis://h/abc']) {
      try {
        criarOpcoesRedis(url, 'api');
        throw new Error('deveria falhar');
      } catch (erro) {
        expect(erro).toBeInstanceOf(RedisUrlInvalidaError);
        expect((erro as Error).message).not.toContain(url);
      }
    }
  });

  it('a reconexão cresce e respeita o teto', () => {
    expect(estrategiaDeReconexao(1)).toBe(200);
    expect(estrategiaDeReconexao(10)).toBe(2000);
    expect(estrategiaDeReconexao(1000)).toBe(5000);
  });

  it('não deve expor host nem senha ao descrever erros', () => {
    const erro = Object.assign(
      new Error('connect ECONNREFUSED redis://u:segredo@10.0.0.1:6379'),
      { code: 'ECONNREFUSED' },
    );

    const texto = descreverErroRedis(erro);

    expect(texto).toBe('ECONNREFUSED');
    expect(texto).not.toContain('segredo');
  });
});
