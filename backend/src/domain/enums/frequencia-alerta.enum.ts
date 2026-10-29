export const FrequenciaAlerta = {
  DIARIA: 'DIARIA',
  SEMANAL: 'SEMANAL',
} as const;

export type FrequenciaAlerta =
  (typeof FrequenciaAlerta)[keyof typeof FrequenciaAlerta];
