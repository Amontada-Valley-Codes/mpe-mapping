import type { RegistrationCompanyData } from "@/features/registration/types/registration";

export type CnpjCompany = Required<
  Pick<
    RegistrationCompanyData,
    "cnpj" | "razaoSocial" | "nomeFantasia" | "situacaoCadastral"
  >
>;

export type CnpjGatewayErrorCode =
  | "CNPJ_NAO_ENCONTRADO"
  | "SERVICO_CNPJ_INDISPONIVEL"
  | "LIMITE_EXCEDIDO"
  | "TIMEOUT"
  | "RESPOSTA_INVALIDA";

type CnpjGatewayErrorOptions = {
  retryAfterSeconds?: number;
};

export class CnpjGatewayError extends Error {
  readonly retryAfterSeconds: number | undefined;

  constructor(
    readonly code: CnpjGatewayErrorCode,
    message: string,
    options: CnpjGatewayErrorOptions = {},
  ) {
    super(message);

    this.name = "CnpjGatewayError";
    this.retryAfterSeconds = options.retryAfterSeconds;
  }
}

export interface CnpjGateway {
  consult(cnpj: string, signal?: AbortSignal): Promise<CnpjCompany>;
}
