import type { AuditoriaEntity } from "../entities/auditoria.entity";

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

export interface AuditoriaRepository {
  criar(
    input: CriarAuditoriaInput,
  ): Promise<AuditoriaEntity>;

  listarPorEntidade(
    entidade: string,
    entidadeId: string,
  ): Promise<AuditoriaEntity[]>;

  listarPorAutor(
    autorId: string,
  ): Promise<AuditoriaEntity[]>;

  listarPorRequestId(
    requestId: string,
  ): Promise<AuditoriaEntity[]>;
}