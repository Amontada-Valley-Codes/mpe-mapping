import { beforeEach, describe, expect, it } from "vitest";

import {
  MOCK_REGISTRATION_STORAGE_KEY,
  MockRegistrationGateway,
} from "@/features/registration/gateways/mock-registration-gateway";

import type {
  CreateRegistrationInput,
  UploadRegistrationDocumentInput,
} from "@/features/registration/types/registration";

const createInput: CreateRegistrationInput = {
  cnpj: "11222333000181",
  responsavelNome: "Maria da Silva",
  email: "maria@exemplo.com",
  senha: "Atlas123!",
};

function createDocuments(): UploadRegistrationDocumentInput[] {
  return [
    {
      tipo: "CARTAO_CNPJ",
      arquivo: new File(["conteudo-cartao-cnpj"], "cartao-cnpj.pdf", {
        type: "application/pdf",
      }),
    },
    {
      tipo: "CONTRATO_SOCIAL",
      arquivo: new File(["conteudo-contrato"], "contrato-social.pdf", {
        type: "application/pdf",
      }),
    },
    {
      tipo: "COMPROVANTE_ENDERECO",
      arquivo: new File(["conteudo-comprovante"], "comprovante-endereco.pdf", {
        type: "application/pdf",
      }),
    },
    {
      tipo: "DOCUMENTO_SOCIO",
      arquivo: new File(["conteudo-documento"], "documento-socio.pdf", {
        type: "application/pdf",
      }),
    },
  ];
}

async function reachConfirmation(
  gateway: MockRegistrationGateway,
): Promise<void> {
  await gateway.submitCnpj({
    cnpj: "11.222.333/0001-81",
  });

  await gateway.createRegistration(createInput);
}

describe("MockRegistrationGateway", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
  });

  it("inicia sem cadastro em andamento", async () => {
    const gateway = new MockRegistrationGateway();

    await expect(gateway.getCurrent()).resolves.toBeNull();
  });

  it("consulta o CNPJ e avança para o responsável", async () => {
    const gateway = new MockRegistrationGateway();

    const snapshot = await gateway.submitCnpj({
      cnpj: "11.222.333/0001-81",
    });

    expect(snapshot.proximaEtapa).toBe("INFORMAR_RESPONSAVEL");

    expect(snapshot.dados.cnpj).toBe("11222333000181");
    expect(snapshot.dados.razaoSocial).toBe("Empresa Exemplo LTDA");
  });

  it("restaura o cadastro usando uma nova instância", async () => {
    const firstGateway = new MockRegistrationGateway();

    await firstGateway.submitCnpj({
      cnpj: "11.222.333/0001-81",
    });

    const gatewayAfterRefresh = new MockRegistrationGateway();

    const restoredSnapshot = await gatewayAfterRefresh.getCurrent();

    expect(restoredSnapshot?.proximaEtapa).toBe("INFORMAR_RESPONSAVEL");

    expect(restoredSnapshot?.dados.cnpj).toBe("11222333000181");
  });

  it("não persiste a senha do responsável", async () => {
    const gateway = new MockRegistrationGateway();

    await reachConfirmation(gateway);

    const storedValue = window.sessionStorage.getItem(
      MOCK_REGISTRATION_STORAGE_KEY,
    );

    expect(storedValue).not.toBeNull();
    expect(storedValue).not.toContain(createInput.senha);
    expect(storedValue).not.toContain("confirmarSenha");
  });

  it("impede a confirmação antes da etapa correta", async () => {
    const gateway = new MockRegistrationGateway();

    await gateway.submitCnpj({
      cnpj: "11.222.333/0001-81",
    });

    await expect(gateway.confirmData()).rejects.toMatchObject({
      code: "INVALID_STEP",
      message: "Esta etapa ainda não está disponível.",
    });
  });

  it("informa quando a sessão do cadastro expirou", async () => {
    const gateway = new MockRegistrationGateway();

    await expect(gateway.confirmData()).rejects.toMatchObject({
      code: "SESSION_EXPIRED",
    });
  });

  it("exige todos os documentos obrigatórios", async () => {
    const gateway = new MockRegistrationGateway();

    await reachConfirmation(gateway);
    await gateway.confirmData();

    const incompleteDocuments = createDocuments().slice(0, 3);

    await expect(
      gateway.submitDocuments(incompleteDocuments),
    ).rejects.toMatchObject({
      code: "INVALID_DOCUMENTS",
    });
  });

  it("conclui o envio sem persistir arquivos", async () => {
    const gateway = new MockRegistrationGateway();

    await reachConfirmation(gateway);
    await gateway.confirmData();

    const snapshot = await gateway.submitDocuments(createDocuments());

    expect(snapshot.statusCadastro).toBe("EM_ANALISE");
    expect(snapshot.proximaEtapa).toBe("ACOMPANHAR_STATUS");

    const storedValue = window.sessionStorage.getItem(
      MOCK_REGISTRATION_STORAGE_KEY,
    );

    expect(storedValue).not.toContain("cartao-cnpj.pdf");
    expect(storedValue).not.toContain("conteudo-cartao-cnpj");
    expect(storedValue).not.toContain("documento-socio.pdf");
  });

  it("descarta um estado armazenado inválido", async () => {
    window.sessionStorage.setItem(
      MOCK_REGISTRATION_STORAGE_KEY,
      JSON.stringify({
        statusCadastro: "STATUS_INVENTADO",
        proximaEtapa: "ETAPA_INVENTADA",
        dados: {},
      }),
    );

    const gateway = new MockRegistrationGateway();

    await expect(gateway.getCurrent()).resolves.toBeNull();

    expect(
      window.sessionStorage.getItem(MOCK_REGISTRATION_STORAGE_KEY),
    ).toBeNull();
  });

  it("volta para a etapa autorizada pelo gateway", async () => {
    const gateway = new MockRegistrationGateway();

    await reachConfirmation(gateway);

    const previousSnapshot = await gateway.goBack();

    expect(previousSnapshot?.proximaEtapa).toBe("INFORMAR_RESPONSAVEL");

    await expect(gateway.getCurrent()).resolves.toMatchObject({
      proximaEtapa: "INFORMAR_RESPONSAVEL",
    });
  });

  it("reinicia o ambiente simulado", async () => {
    const gateway = new MockRegistrationGateway();

    await gateway.submitCnpj({
      cnpj: "11.222.333/0001-81",
    });

    await gateway.reset();

    await expect(gateway.getCurrent()).resolves.toBeNull();
  });
});
