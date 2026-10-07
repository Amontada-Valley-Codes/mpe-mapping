import { beforeEach, describe, expect, it } from "vitest";

import {
  MOCK_REGISTRATION_STORAGE_KEY,
  MockRegistrationGateway,
} from "@/features/registration/gateways/mock-registration-gateway";

import type { CreateRegistrationInput } from "@/features/registration/types/registration";

const createInput: CreateRegistrationInput = {
  cnpj: "11222333000181",
  responsavelNome: "Maria da Silva",
  email: "maria@exemplo.com",
  senha: "Atlas123!",
};

async function reachConfirmation(
  gateway: MockRegistrationGateway,
): Promise<void> {
  await gateway.submitCnpj({
    cnpj: "11.222.333/0001-81",
  });

  await gateway.createRegistration(createInput);
}

async function reachCnaes(gateway: MockRegistrationGateway): Promise<void> {
  await reachConfirmation(gateway);
  await gateway.confirmData();
}

async function reachMunicipios(gateway: MockRegistrationGateway): Promise<void> {
  await reachCnaes(gateway);
  await gateway.submitCnaes({ cnaes: ["4711302"] });
}

async function reachPreferencias(gateway: MockRegistrationGateway): Promise<void> {
  await reachMunicipios(gateway);
  await gateway.submitMunicipios({
    municipiosInteresse: [{ codigoIbge: "2304400", nome: "Fortaleza" }],
  });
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

  it("avança da confirmação para a etapa de CNAEs", async () => {
    const gateway = new MockRegistrationGateway();

    await reachConfirmation(gateway);
    const snapshot = await gateway.confirmData();

    expect(snapshot.proximaEtapa).toBe("DEFINIR_CNAES");
  });

  it("rejeita CNAEs inválidos", async () => {
    const gateway = new MockRegistrationGateway();

    await reachCnaes(gateway);

    await expect(
      gateway.submitCnaes({ cnaes: ["123"] }),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });

  it("avança dos CNAEs para os municípios de interesse", async () => {
    const gateway = new MockRegistrationGateway();

    await reachCnaes(gateway);
    const snapshot = await gateway.submitCnaes({ cnaes: ["4711-3/02"] });

    expect(snapshot.proximaEtapa).toBe("DEFINIR_MUNICIPIOS");
    expect(snapshot.dados.cnaes).toEqual(["4711302"]);
  });

  it("rejeita cadastro sem nenhum município de interesse", async () => {
    const gateway = new MockRegistrationGateway();

    await reachMunicipios(gateway);

    await expect(
      gateway.submitMunicipios({ municipiosInteresse: [] }),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });

  it("avança dos municípios para as preferências", async () => {
    const gateway = new MockRegistrationGateway();

    await reachMunicipios(gateway);

    const snapshot = await gateway.submitMunicipios({
      municipiosInteresse: [{ codigoIbge: "2304400", nome: "Fortaleza" }],
    });

    expect(snapshot.proximaEtapa).toBe("DEFINIR_PREFERENCIAS");
  });

  it("conclui o cadastro como PENDENTE após as preferências, nunca como aprovação automática", async () => {
    const gateway = new MockRegistrationGateway();

    await reachPreferencias(gateway);

    const snapshot = await gateway.submitPreferencias({
      limiteDiarioDigest: 15,
    });

    expect(snapshot.statusCadastro).toBe("PENDENTE");
    expect(snapshot.proximaEtapa).toBe("ACOMPANHAR_STATUS");
    expect(snapshot.dados.limiteDiarioDigest).toBe(15);
  });

  it("rejeita um limite diário fora da faixa permitida", async () => {
    const gateway = new MockRegistrationGateway();

    await reachPreferencias(gateway);

    await expect(
      gateway.submitPreferencias({ limiteDiarioDigest: 0 }),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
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

  it("impede voltar depois que o cadastro foi enviado para análise", async () => {
    const gateway = new MockRegistrationGateway();

    await reachPreferencias(gateway);
    await gateway.submitPreferencias({ limiteDiarioDigest: 10 });

    await expect(gateway.goBack()).rejects.toMatchObject({
      code: "INVALID_STEP",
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
