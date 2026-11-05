import type { OportunidadeAcompanhadaEntity } from '../entities/alerta.entity';

export interface AcompanhadaRepository {
  /** Idempotente: acompanhar de novo a mesma oportunidade devolve o registro existente. */
  adicionar(
    empresaId: string,
    numeroControlePncp: string,
  ): Promise<OportunidadeAcompanhadaEntity>;

  /** Idempotente: remover o que não existe não dá erro. */
  remover(empresaId: string, numeroControlePncp: string): Promise<void>;

  /** Mais recentes primeiro. */
  listarNumerosPorEmpresa(empresaId: string): Promise<string[]>;

  /** Uma consulta para várias empresas, para o job não consultar empresa por empresa. */
  listarPorEmpresas(
    empresaIds: string[],
  ): Promise<OportunidadeAcompanhadaEntity[]>;
}
