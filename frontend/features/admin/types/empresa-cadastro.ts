/**
 * Modelo de acesso da empresa (ERS Seção 9).
 *
 * Estados possíveis: PENDENTE, LIBERADO, SUSPENSO.
 * Transições permitidas: PENDENTE → LIBERADO; LIBERADO → SUSPENSO;
 * SUSPENSO → LIBERADO. A empresa nunca altera seu próprio estado — apenas
 * o administrador, através da fila de curadoria.
 */
export type StatusAcessoEmpresa = "PENDENTE" | "LIBERADO" | "SUSPENSO";

export type DecisaoAdministrativa = {
  data: string;
  usuarioAdmin: string;
  decisao: "LIBERAR" | "SUSPENDER";
  justificativa?: string;
};

export type EmpresaCadastro = {
  id: string;
  cnpj: string;
  razaoSocial: string;
  nomeFantasia?: string;
  responsavelNome: string;
  email: string;
  cnaes: string[];
  municipiosInteresse: string[];
  status: StatusAcessoEmpresa;
  enviadoEm: string;
  historico: DecisaoAdministrativa[];
};
