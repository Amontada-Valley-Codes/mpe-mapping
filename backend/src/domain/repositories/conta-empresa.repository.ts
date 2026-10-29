export const CONTA_EMPRESA_REPOSITORY = Symbol('CONTA_EMPRESA_REPOSITORY');

export type FrequenciaAlerta = 'DIARIA' | 'SEMANAL' | 'DESLIGADA';

export type PreferenciaAlerta = {
  frequencia: FrequenciaAlerta;
  aviso3Dias: boolean;
  aviso1Dia: boolean;
};

/** Dados da conta da empresa guardados no servidor (antes ficavam no navegador). */
export interface ContaEmpresaRepository {
  listarAcompanhadas(usuarioId: string): Promise<string[]>;

  acompanhar(usuarioId: string, oportunidadeId: string): Promise<void>;

  deixarDeAcompanhar(usuarioId: string, oportunidadeId: string): Promise<void>;

  /** Junta ids vindos do navegador com os já salvos, sem duplicar. */
  importarAcompanhadas(usuarioId: string, ids: string[]): Promise<void>;

  listarEtiquetas(usuarioId: string): Promise<string[]>;

  substituirEtiquetas(usuarioId: string, etiquetas: string[]): Promise<void>;

  buscarPreferenciaAlerta(usuarioId: string): Promise<PreferenciaAlerta | null>;

  salvarPreferenciaAlerta(
    usuarioId: string,
    preferencia: PreferenciaAlerta,
  ): Promise<void>;
}
