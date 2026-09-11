import { describe, expect, it } from "vitest";

import { MockCnpjGateway } from "@/features/registration/gateways/mock-cnpj-gateway";

const VALID_CNPJ = "11.222.333/0001-81";

describe("MockCnpjGateway", () => {
  it("normaliza o CNPJ e retorna os dados públicos", async () => {
    const gateway = new MockCnpjGateway({
      delayMs: 0,
    });

    await expect(gateway.consult(VALID_CNPJ)).resolves.toEqual({
      cnpj: "11222333000181",
      razaoSocial: "Empresa Exemplo LTDA",
      nomeFantasia: "Empresa Exemplo",
      situacaoCadastral: "ATIVA",
    });
  });

  it.each([
    ["not-found", "CNPJ_NAO_ENCONTRADO"],
    ["unavailable", "SERVICO_CNPJ_INDISPONIVEL"],
    ["rate-limit", "LIMITE_EXCEDIDO"],
    ["timeout", "TIMEOUT"],
    ["invalid-response", "RESPOSTA_INVALIDA"],
  ] as const)(
    "mapeia o cenário %s para o código %s",
    async (scenario, expectedCode) => {
      const gateway = new MockCnpjGateway({
        delayMs: 0,
        scenario,
      });

      await expect(gateway.consult(VALID_CNPJ)).rejects.toMatchObject({
        code: expectedCode,
      });
    },
  );

  it("informa o tempo de espera quando o limite é excedido", async () => {
    const gateway = new MockCnpjGateway({
      delayMs: 0,
      scenario: "rate-limit",
    });

    await expect(gateway.consult(VALID_CNPJ)).rejects.toMatchObject({
      code: "LIMITE_EXCEDIDO",
      retryAfterSeconds: 30,
    });
  });

  it("permite cancelar uma consulta atrasada", async () => {
    const gateway = new MockCnpjGateway({
      delayMs: 1_000,
    });

    const controller = new AbortController();

    const request = gateway.consult(VALID_CNPJ, controller.signal);

    controller.abort();

    await expect(request).rejects.toMatchObject({
      name: "AbortError",
    });
  });
});
