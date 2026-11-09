export type AuditoriaEntity = {
  id: string;

  autorId: string | null;

  acao: string;

  entidade: string;
  entidadeId: string | null;

  requestId: string;
  motivo: string | null;

  dadosAntes: unknown | null;
  dadosDepois: unknown | null;
  metadados: unknown | null;

  criadoEm: Date;
};
