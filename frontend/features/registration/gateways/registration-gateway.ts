import type {
  CnaesStepInput,
  CnpjStepInput,
  CreateRegistrationInput,
  MunicipiosStepInput,
  PreferenciasStepInput,
  RegistrationSnapshot,
} from "@/features/registration/types/registration";

export type RegistrationGatewayErrorCode =
  | "VALIDATION_ERROR"
  | "INVALID_STEP"
  | "SESSION_EXPIRED"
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

  submitCnaes(input: CnaesStepInput): Promise<RegistrationSnapshot>;

  submitMunicipios(input: MunicipiosStepInput): Promise<RegistrationSnapshot>;

  /** Etapa final: define preferências e envia o cadastro para PENDENTE. */
  submitPreferencias(
    input: PreferenciasStepInput,
  ): Promise<RegistrationSnapshot>;

  goBack(): Promise<RegistrationSnapshot | null>;

  reset(): Promise<void>;
}
