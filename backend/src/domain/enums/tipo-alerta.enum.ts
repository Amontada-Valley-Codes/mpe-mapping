export const TipoAlerta = {
  PRAZO_3_DIAS: 'PRAZO_3_DIAS',
  PRAZO_1_DIA: 'PRAZO_1_DIA',
  RESUMO: 'RESUMO',
} as const;

export type TipoAlerta = (typeof TipoAlerta)[keyof typeof TipoAlerta];
