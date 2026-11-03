import type { AuditoriaEntity } from '../entities/auditoria.entity';

export type CriarAuditoriaInput = {
  autorId?: string | null;

  acao: string;

  entidade: string;
  entidadeId?: string | null;

  requestId: string;
  motivo?: string | null;

  dadosAntes?: unknown | null;
  dadosDepois?: unknown | null;
  metadados?: unknown | null;
};

export type ListarAuditoriasInput = {
  pagina: number;
  limite: number;

  entidade?: string;
  entidadeId?: string;

  autorId?: string;
  requestId?: string;

  /**
   * Vários alvos de uma vez (ex.: a empresa e os documentos dela). Quando
   * informado, substitui entidade/entidadeId.
   */
  alvos?: { entidade: string; entidadeIds: string[] }[];
};

export type PaginaAuditoria = {
  itens: AuditoriaEntity[];

  pagina: number;
  limite: number;

  total: number;
  totalPaginas: number;
};

export interface AuditoriaRepository {
  registrar(
    input: CriarAuditoriaInput,
  ): Promise<AuditoriaEntity>;

  listar(
    input: ListarAuditoriasInput,
  ): Promise<PaginaAuditoria>;
}