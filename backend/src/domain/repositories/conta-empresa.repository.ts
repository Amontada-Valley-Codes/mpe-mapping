export const CONTA_EMPRESA_REPOSITORY = Symbol('CONTA_EMPRESA_REPOSITORY');

/**
 * Etiquetas da conta da empresa. Acompanhadas e preferências de alerta ficam
 * no módulo de alertas (presentation/alertas), por empresa.
 */
export interface ContaEmpresaRepository {
  listarEtiquetas(usuarioId: string): Promise<string[]>;

  substituirEtiquetas(usuarioId: string, etiquetas: string[]): Promise<void>;
}
