import type { FrequenciaAlerta } from '../enums/frequencia-alerta.enum';

export type PreferenciaAlertaEntity = {
  id: string;
  empresaId: string;
  ativo: boolean;
  frequencia: FrequenciaAlerta;
  ultimoResumoEm: Date | null;
  criadoEm: Date;
  atualizadoEm: Date;
};

export type OportunidadeAcompanhadaEntity = {
  id: string;
  empresaId: string;
  numeroControlePncp: string;
  criadoEm: Date;
};
