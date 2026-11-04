import type { Env } from './env';

/**
 * Endereço em que o backend escuta. Em produção ele fica atrás do nginx, na
 * mesma máquina, então escuta só em 127.0.0.1: a porta 3001 não fica alcançável
 * de fora (o que permitiria forjar X-Forwarded-For e fugir do limite de
 * tentativas de login). HOST sobrescreve, para quem roda em contêiner.
 */
export function hostDeEscuta(env: Pick<Env, 'NODE_ENV' | 'HOST'>): string {
  if (env.HOST) return env.HOST;

  return env.NODE_ENV === 'production' ? '127.0.0.1' : '0.0.0.0';
}

/** A documentação interativa (/docs) só existe fora de produção. */
export function expoeDocumentacao(env: Pick<Env, 'NODE_ENV'>): boolean {
  return env.NODE_ENV !== 'production';
}
