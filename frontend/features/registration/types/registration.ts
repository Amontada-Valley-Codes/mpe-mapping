/**
 * Fluxo de cadastro de empresa (ERS Seção 9).
 *
 * CNPJ → consulta/enriquecimento → confirmação dos dados → configuração
 * de CNAE → configuração de municípios → preferências → cadastro
 * pendente → administrador libera → empresa pode usar oportunidades.
 *
 * Não há etapa de upload/análise de documentos nem ciclo de correção no
 * produto real — isso pertencia a um template genérico anterior e foi
 * removido para alinhar com o ERS.
 */
export const REGISTRATION_STEPS = [
  "INFORMAR_CNPJ",
  "INFORMAR_RESPONSAVEL",
  "CONFIRMAR_DADOS",
  "DEFINIR_CNAES",
  "DEFINIR_MUNICIPIOS",
  "DEFINIR_PREFERENCIAS",
  "ACOMPANHAR_STATUS",
] as const;

export type RegistrationStep = (typeof REGISTRATION_STEPS)[number];

/**
 * Estados do cadastro. A partir de PENDENTE, apenas o administrador altera
 * o status (a empresa nunca muda seu próprio estado) — ver
 * features/admin.
 */
export type RegistrationStatus = "RASCUNHO" | "PENDENTE" | "LIBERADO" | "SUSPENSO";

export type MunicipioInteresse = {
  codigoIbge: string;
  nome: string;
};

export type RegistrationCompanyData = {
  cnpj: string;
  razaoSocial?: string;
  nomeFantasia?: string;
  situacaoCadastral?: string;
  responsavelNome?: string;
  email?: string;
  cnaes?: string[];
  municipiosInteresse?: MunicipioInteresse[];
  limiteDiarioDigest?: number;
};

export type RegistrationSnapshot = {
  empresaId?: string;
  statusCadastro: RegistrationStatus;
  proximaEtapa: RegistrationStep;
  dados: RegistrationCompanyData;
};

export type CnpjStepInput = {
  cnpj: string;
};

export type ResponsibleStepInput = {
  responsavelNome: string;
  email: string;
  senha: string;
  confirmarSenha: string;
};

export type CreateRegistrationInput = {
  cnpj: string;
  responsavelNome: string;
  email: string;
  senha: string;
};

export type CnaesStepInput = {
  cnaes: string[];
};

export type MunicipiosStepInput = {
  municipiosInteresse: MunicipioInteresse[];
};

export type PreferenciasStepInput = {
  limiteDiarioDigest: number;
};
