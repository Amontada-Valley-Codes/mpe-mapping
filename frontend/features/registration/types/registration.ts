export const REGISTRATION_STEPS = [
  "INFORMAR_CNPJ",
  "INFORMAR_RESPONSAVEL",
  "CONFIRMAR_DADOS",
  "ENVIAR_DOCUMENTOS",
  "ACOMPANHAR_STATUS",
] as const;

export type RegistrationStep = (typeof REGISTRATION_STEPS)[number];

export type RegistrationStatus =
  | "RASCUNHO"
  | "DOCUMENTOS_PENDENTES"
  | "PROCESSANDO"
  | "EM_ANALISE"
  | "CORRECAO_NECESSARIA"
  | "APROVADO"
  | "REJEITADO"
  | "BLOQUEADO";

export type RegistrationCompanyData = {
  cnpj: string;
  razaoSocial?: string;
  nomeFantasia?: string;
  situacaoCadastral?: string;
  responsavelNome?: string;
  email?: string;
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

export type RegistrationDocumentType =
  | "CARTAO_CNPJ"
  | "CONTRATO_SOCIAL"
  | "COMPROVANTE_ENDERECO"
  | "DOCUMENTO_SOCIO";

export type UploadRegistrationDocumentInput = {
  tipo: RegistrationDocumentType;
  arquivo: File;
};
