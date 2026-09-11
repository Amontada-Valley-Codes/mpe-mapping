import {
  CnpjGatewayError,
  type CnpjCompany,
  type CnpjGateway,
} from "@/features/registration/gateways/cnpj-gateway";

import { normalizeCnpj } from "@/features/registration/schemas/registration-schemas";

export type MockCnpjScenario =
  | "success"
  | "not-found"
  | "unavailable"
  | "rate-limit"
  | "timeout"
  | "invalid-response";

type MockCnpjScenarioResolver = (cnpj: string) => MockCnpjScenario;

type MockCnpjGatewayOptions = {
  delayMs?: number;
  scenario?: MockCnpjScenario | MockCnpjScenarioResolver;
  company?: CnpjCompany;
};

const DEFAULT_COMPANY: CnpjCompany = {
  cnpj: "11222333000181",
  razaoSocial: "Empresa Exemplo LTDA",
  nomeFantasia: "Empresa Exemplo",
  situacaoCadastral: "ATIVA",
};

function createAbortError(): DOMException {
  return new DOMException("A consulta foi cancelada.", "AbortError");
}

function waitForDelay(delayMs: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) {
    return Promise.reject(createAbortError());
  }

  if (delayMs <= 0) {
    return Promise.resolve();
  }

  return new Promise((resolve, reject) => {
    const timeoutId = setTimeout(() => {
      signal?.removeEventListener("abort", handleAbort);
      resolve();
    }, delayMs);

    function handleAbort(): void {
      clearTimeout(timeoutId);
      signal?.removeEventListener("abort", handleAbort);
      reject(createAbortError());
    }

    signal?.addEventListener("abort", handleAbort, {
      once: true,
    });
  });
}

export class MockCnpjGateway implements CnpjGateway {
  private readonly delayMs: number;
  private readonly scenario: MockCnpjScenario | MockCnpjScenarioResolver;
  private readonly company: CnpjCompany;

  constructor(options: MockCnpjGatewayOptions = {}) {
    this.delayMs = options.delayMs ?? 650;
    this.scenario = options.scenario ?? "success";
    this.company = options.company ?? DEFAULT_COMPANY;
  }

  async consult(cnpj: string, signal?: AbortSignal): Promise<CnpjCompany> {
    const normalizedCnpj = normalizeCnpj(cnpj);

    await waitForDelay(this.delayMs, signal);

    const selectedScenario =
      typeof this.scenario === "function"
        ? this.scenario(normalizedCnpj)
        : this.scenario;

    if (selectedScenario === "not-found") {
      throw new CnpjGatewayError(
        "CNPJ_NAO_ENCONTRADO",
        "Não encontramos uma empresa vinculada a este CNPJ.",
      );
    }

    if (selectedScenario === "unavailable") {
      throw new CnpjGatewayError(
        "SERVICO_CNPJ_INDISPONIVEL",
        "O serviço de consulta está indisponível. Tente novamente.",
      );
    }

    if (selectedScenario === "rate-limit") {
      throw new CnpjGatewayError(
        "LIMITE_EXCEDIDO",
        "O limite de consultas foi atingido. Aguarde antes de tentar novamente.",
        {
          retryAfterSeconds: 30,
        },
      );
    }

    if (selectedScenario === "timeout") {
      throw new CnpjGatewayError(
        "TIMEOUT",
        "A consulta demorou mais que o esperado. Tente novamente.",
      );
    }

    if (selectedScenario === "invalid-response") {
      throw new CnpjGatewayError(
        "RESPOSTA_INVALIDA",
        "O serviço retornou dados inválidos para este CNPJ.",
      );
    }

    return {
      ...this.company,
      cnpj: normalizedCnpj,
    };
  }
}
