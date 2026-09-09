import type {
  CnpjStepInput,
  CreateRegistrationInput,
  RegistrationSnapshot,
  UploadRegistrationDocumentInput,
} from "@/features/registration/types/registration";

export type RegistrationGatewayErrorCode =
  | "VALIDATION_ERROR"
  | "INVALID_STEP"
  | "SESSION_EXPIRED"
  | "INVALID_DOCUMENTS"
  | "SERVICE_UNAVAILABLE";

export class RegistrationGatewayError extends Error {
  readonly name = "RegistrationGatewayError";

  constructor(
    readonly code: RegistrationGatewayErrorCode,
    message: string,
  ) {
    super(message);
  }
}

export interface RegistrationGateway {
  getCurrent(): Promise<RegistrationSnapshot | null>;

  submitCnpj(input: CnpjStepInput): Promise<RegistrationSnapshot>;

  createRegistration(
    input: CreateRegistrationInput,
  ): Promise<RegistrationSnapshot>;

  confirmData(): Promise<RegistrationSnapshot>;

  submitDocuments(
    documents: UploadRegistrationDocumentInput[],
  ): Promise<RegistrationSnapshot>;

  goBack(): Promise<RegistrationSnapshot | null>;

  reset(): Promise<void>;
}
