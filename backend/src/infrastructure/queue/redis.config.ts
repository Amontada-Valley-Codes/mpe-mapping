import type { ConnectionOptions } from 'bullmq';

/**
 * "api": produtor da fila. Falha rápido quando o Redis está fora do ar, para o
 * upload não ficar preso (o documento já foi salvo e o reenfileirador cuida dele).
 * "worker": consumidor. O BullMQ exige maxRetriesPerRequest = null nas conexões
 * bloqueantes, e o worker precisa esperar o Redis voltar em vez de cair.
 */
export type PapelConexaoRedis = 'api' | 'worker';

export class RedisUrlInvalidaError extends Error {
  constructor() {
    // Nunca inclui a URL: ela pode ter senha.
    super('REDIS_URL inválida.');
    this.name = 'RedisUrlInvalidaError';
  }
}

const ESPERA_MAXIMA_RECONEXAO_MS = 5_000;
const TEMPO_MAXIMO_CONEXAO_MS = 5_000;

export function estrategiaDeReconexao(tentativa: number): number {
  return Math.min(tentativa * 200, ESPERA_MAXIMA_RECONEXAO_MS);
}

export function criarOpcoesRedis(
  redisUrl: string,
  papel: PapelConexaoRedis,
): ConnectionOptions {
  let url: URL;

  try {
    url = new URL(redisUrl);
  } catch {
    throw new RedisUrlInvalidaError();
  }

  if (url.protocol !== 'redis:' && url.protocol !== 'rediss:') {
    throw new RedisUrlInvalidaError();
  }

  const banco = url.pathname.length > 1 ? Number(url.pathname.slice(1)) : 0;

  if (!Number.isInteger(banco) || banco < 0) {
    throw new RedisUrlInvalidaError();
  }

  return {
    host: url.hostname,
    port: url.port ? Number(url.port) : 6379,
    username: url.username ? decodeURIComponent(url.username) : undefined,
    password: url.password ? decodeURIComponent(url.password) : undefined,
    db: banco,
    ...(url.protocol === 'rediss:' ? { tls: {} } : {}),
    connectionName: `atlas-${papel}`,
    connectTimeout: TEMPO_MAXIMO_CONEXAO_MS,
    retryStrategy: estrategiaDeReconexao,
    ...(papel === 'worker'
      ? { maxRetriesPerRequest: null }
      : { enableOfflineQueue: false, maxRetriesPerRequest: 1 }),
  };
}

/** Texto de erro de conexão sem host, usuário ou senha. */
export function descreverErroRedis(erro: unknown): string {
  if (erro instanceof Error) {
    const codigo = (erro as NodeJS.ErrnoException).code;

    return codigo ?? erro.name;
  }

  return 'erro desconhecido';
}
