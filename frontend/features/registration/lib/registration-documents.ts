import type { RegistrationDocumentType } from "@/features/registration/types/registration";

export const MAX_REGISTRATION_FILE_SIZE = 10 * 1024 * 1024;

export const ACCEPTED_REGISTRATION_FILE_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
] as const;

export type RegistrationDocumentDefinition = {
  type: RegistrationDocumentType;
  title: string;
  description: string;
};

export const REGISTRATION_DOCUMENTS = [
  {
    type: "CARTAO_CNPJ",
    title: "Cartão CNPJ",
    description: "Comprovante de inscrição e situação cadastral.",
  },
  {
    type: "CONTRATO_SOCIAL",
    title: "Contrato social",
    description: "Contrato social ou documento equivalente.",
  },
  {
    type: "COMPROVANTE_ENDERECO",
    title: "Comprovante de endereço",
    description: "Comprovante recente do endereço da empresa.",
  },
  {
    type: "DOCUMENTO_SOCIO",
    title: "Documento do sócio",
    description: "Documento oficial de identificação do responsável.",
  },
] as const satisfies readonly RegistrationDocumentDefinition[];

export function validateRegistrationFile(file: File): string | null {
  if (
    !ACCEPTED_REGISTRATION_FILE_TYPES.includes(
      file.type as (typeof ACCEPTED_REGISTRATION_FILE_TYPES)[number],
    )
  ) {
    return "Envie um arquivo PDF, JPEG ou PNG.";
  }

  if (file.size === 0) {
    return "O arquivo selecionado está vazio.";
  }

  if (file.size > MAX_REGISTRATION_FILE_SIZE) {
    return "O arquivo deve possuir no máximo 10 MB.";
  }

  return null;
}

export function formatFileSize(size: number): string {
  if (size < 1024 * 1024) {
    return `${Math.ceil(size / 1024)} KB`;
  }

  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}
