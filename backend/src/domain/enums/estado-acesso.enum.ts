export const EstadoAcesso = {
  PENDENTE: 'PENDENTE',
  LIBERADO: 'LIBERADO',
  SUSPENSO: 'SUSPENSO',
} as const;

export type EstadoAcesso =
  (typeof EstadoAcesso)[keyof typeof EstadoAcesso];