export const StatusEnvioAlerta = {
  ENVIADO: 'ENVIADO',
  FALHOU: 'FALHOU',
} as const;

export type StatusEnvioAlerta =
  (typeof StatusEnvioAlerta)[keyof typeof StatusEnvioAlerta];
