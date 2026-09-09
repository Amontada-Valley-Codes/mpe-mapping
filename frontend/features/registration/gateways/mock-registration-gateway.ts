import {
  cnpjStepSchema,
  createRegistrationSchema,
} from "@/features/registration/schemas/registration-schemas";

import {
  RegistrationGatewayError,
  type RegistrationGateway,
} from "@/features/registration/gateways/registration-gateway";

import {
  REGISTRATION_STEPS,
  type CnpjStepInput,
  type CreateRegistrationInput,
  type RegistrationDocumentType,
  type RegistrationSnapshot,
  type RegistrationStatus,
  type UploadRegistrationDocumentInput,
} from "@/features/registration/types/registration";

export const MOCK_REGISTRATION_STORAGE_KEY = "atlas:mock-registration";

const REGISTRATION_STATUSES: readonly RegistrationStatus[] = [
  "RASCUNHO",
  "DOCUMENTOS_PENDENTES",
  "PROCESSANDO",
  "EM_ANALISE",
  "CORRECAO_NECESSARIA",
  "APROVADO",
  "REJEITADO",
  "BLOQUEADO",
];

const REQUIRED_DOCUMENTS: readonly RegistrationDocumentType[] = [
  "CARTAO_CNPJ",
  "CONTRATO_SOCIAL",
  "COMPROVANTE_ENDERECO",
  "DOCUMENTO_SOCIO",
];

type RegistrationStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function getSessionStorage(): RegistrationStorage | null {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

function cloneSnapshot(snapshot: RegistrationSnapshot): RegistrationSnapshot {
  return {
    ...snapshot,
    dados: {
      ...snapshot.dados,
    },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isRegistrationSnapshot(value: unknown): value is RegistrationSnapshot {
  if (!isRecord(value) || !isRecord(value.dados)) {
    return false;
  }

  const validStep = REGISTRATION_STEPS.includes(
    value.proximaEtapa as (typeof REGISTRATION_STEPS)[number],
  );

  const validStatus = REGISTRATION_STATUSES.includes(
    value.statusCadastro as RegistrationStatus,
  );

  const validCompanyId =
    value.empresaId === undefined || typeof value.empresaId === "string";

  return (
    validStep &&
    validStatus &&
    validCompanyId &&
    typeof value.dados.cnpj === "string"
  );
}

export class MockRegistrationGateway implements RegistrationGateway {
  private memorySnapshot: RegistrationSnapshot | null = null;

  constructor(
    private readonly storage: RegistrationStorage | null = getSessionStorage(),
  ) {}

  async getCurrent(): Promise<RegistrationSnapshot | null> {
    const snapshot = this.readSnapshot();

    return Promise.resolve(snapshot ? cloneSnapshot(snapshot) : null);
  }

  async submitCnpj(input: CnpjStepInput): Promise<RegistrationSnapshot> {
    const currentSnapshot = this.readSnapshot();

    if (currentSnapshot) {
      throw new RegistrationGatewayError(
        "INVALID_STEP",
        "Já existe um cadastro em andamento.",
      );
    }

    const result = cnpjStepSchema.safeParse(input);

    if (!result.success) {
      throw new RegistrationGatewayError(
        "VALIDATION_ERROR",
        result.error.issues[0]?.message ?? "Não foi possível validar o CNPJ.",
      );
    }

    const snapshot: RegistrationSnapshot = {
      statusCadastro: "RASCUNHO",
      proximaEtapa: "INFORMAR_RESPONSAVEL",
      dados: {
        cnpj: result.data.cnpj,
        razaoSocial: "Empresa Exemplo LTDA",
        nomeFantasia: "Empresa Exemplo",
        situacaoCadastral: "ATIVA",
      },
    };

    return Promise.resolve(this.writeSnapshot(snapshot));
  }

  async createRegistration(
    input: CreateRegistrationInput,
  ): Promise<RegistrationSnapshot> {
    const currentSnapshot = this.requireCurrent("INFORMAR_RESPONSAVEL");

    const result = createRegistrationSchema.safeParse(input);

    if (!result.success) {
      throw new RegistrationGatewayError(
        "VALIDATION_ERROR",
        result.error.issues[0]?.message ??
          "Não foi possível validar os dados do responsável.",
      );
    }

    if (result.data.cnpj !== currentSnapshot.dados.cnpj) {
      throw new RegistrationGatewayError(
        "INVALID_STEP",
        "O CNPJ informado não pertence ao cadastro atual.",
      );
    }

    const snapshot: RegistrationSnapshot = {
      empresaId: "empresa_mock_001",
      statusCadastro: "RASCUNHO",
      proximaEtapa: "CONFIRMAR_DADOS",
      dados: {
        ...currentSnapshot.dados,
        responsavelNome: result.data.responsavelNome,
        email: result.data.email,
      },
    };

    return Promise.resolve(this.writeSnapshot(snapshot));
  }

  async confirmData(): Promise<RegistrationSnapshot> {
    const currentSnapshot = this.requireCurrent("CONFIRMAR_DADOS");

    const snapshot: RegistrationSnapshot = {
      ...currentSnapshot,
      statusCadastro: "DOCUMENTOS_PENDENTES",
      proximaEtapa: "ENVIAR_DOCUMENTOS",
    };

    return Promise.resolve(this.writeSnapshot(snapshot));
  }

  async submitDocuments(
    documents: UploadRegistrationDocumentInput[],
  ): Promise<RegistrationSnapshot> {
    const currentSnapshot = this.requireCurrent("ENVIAR_DOCUMENTOS");

    const receivedTypes = new Set(documents.map((document) => document.tipo));

    const hasAllDocuments = REQUIRED_DOCUMENTS.every((type) =>
      receivedTypes.has(type),
    );

    const hasEmptyFile = documents.some(
      (document) => document.arquivo.size === 0,
    );

    if (
      documents.length !== REQUIRED_DOCUMENTS.length ||
      receivedTypes.size !== REQUIRED_DOCUMENTS.length ||
      !hasAllDocuments ||
      hasEmptyFile
    ) {
      throw new RegistrationGatewayError(
        "INVALID_DOCUMENTS",
        "Envie todos os documentos obrigatórios.",
      );
    }

    const snapshot: RegistrationSnapshot = {
      ...currentSnapshot,
      statusCadastro: "EM_ANALISE",
      proximaEtapa: "ACOMPANHAR_STATUS",
    };

    return Promise.resolve(this.writeSnapshot(snapshot));
  }
  async goBack(): Promise<RegistrationSnapshot | null> {
    const currentSnapshot = this.readSnapshot();

    if (!currentSnapshot) {
      throw new RegistrationGatewayError(
        "SESSION_EXPIRED",
        "Sua sessão de cadastro expirou. Comece novamente.",
      );
    }

    if (currentSnapshot.proximaEtapa === "INFORMAR_RESPONSAVEL") {
      await this.reset();

      return null;
    }

    if (currentSnapshot.proximaEtapa === "CONFIRMAR_DADOS") {
      return this.writeSnapshot({
        ...currentSnapshot,
        proximaEtapa: "INFORMAR_RESPONSAVEL",
      });
    }

    if (currentSnapshot.proximaEtapa === "ENVIAR_DOCUMENTOS") {
      return this.writeSnapshot({
        ...currentSnapshot,
        statusCadastro: "RASCUNHO",
        proximaEtapa: "CONFIRMAR_DADOS",
      });
    }

    throw new RegistrationGatewayError(
      "INVALID_STEP",
      "Não é possível voltar depois que o cadastro foi enviado para análise.",
    );
  }

  async reset(): Promise<void> {
    this.memorySnapshot = null;
    this.storage?.removeItem(MOCK_REGISTRATION_STORAGE_KEY);

    return Promise.resolve();
  }

  private requireCurrent(
    expectedStep: RegistrationSnapshot["proximaEtapa"],
  ): RegistrationSnapshot {
    const snapshot = this.readSnapshot();

    if (!snapshot) {
      throw new RegistrationGatewayError(
        "SESSION_EXPIRED",
        "Sua sessão de cadastro expirou. Comece novamente.",
      );
    }

    if (snapshot.proximaEtapa !== expectedStep) {
      throw new RegistrationGatewayError(
        "INVALID_STEP",
        "Esta etapa ainda não está disponível.",
      );
    }

    return snapshot;
  }

  private readSnapshot(): RegistrationSnapshot | null {
    if (!this.storage) {
      return this.memorySnapshot ? cloneSnapshot(this.memorySnapshot) : null;
    }

    const storedValue = this.storage.getItem(MOCK_REGISTRATION_STORAGE_KEY);

    if (!storedValue) {
      return null;
    }

    try {
      const parsedValue: unknown = JSON.parse(storedValue);

      if (!isRegistrationSnapshot(parsedValue)) {
        this.storage.removeItem(MOCK_REGISTRATION_STORAGE_KEY);

        return null;
      }

      return cloneSnapshot(parsedValue);
    } catch {
      this.storage.removeItem(MOCK_REGISTRATION_STORAGE_KEY);

      return null;
    }
  }

  private writeSnapshot(snapshot: RegistrationSnapshot): RegistrationSnapshot {
    const safeSnapshot = cloneSnapshot(snapshot);

    this.memorySnapshot = safeSnapshot;

    this.storage?.setItem(
      MOCK_REGISTRATION_STORAGE_KEY,
      JSON.stringify(safeSnapshot),
    );

    return cloneSnapshot(safeSnapshot);
  }
}
