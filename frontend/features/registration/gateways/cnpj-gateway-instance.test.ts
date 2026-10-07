import {
  afterEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

describe("cnpjGateway", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("utiliza o mock somente em desenvolvimento", async () => {
    vi.resetModules();

    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv(
      "NEXT_PUBLIC_USE_MOCK_REGISTRATION",
      "true",
    );

    const [
      { cnpjGateway },
      { MockCnpjGateway },
    ] = await Promise.all([
      import(
        "@/features/registration/gateways/cnpj-gateway-instance"
      ),
      import(
        "@/features/registration/gateways/mock-cnpj-gateway"
      ),
    ]);

    expect(cnpjGateway).toBeInstanceOf(
      MockCnpjGateway,
    );
  });

  it("impede o mock em produção", async () => {
    vi.resetModules();

    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv(
      "NEXT_PUBLIC_USE_MOCK_REGISTRATION",
      "true",
    );

    const { cnpjGateway } = await import(
      "@/features/registration/gateways/cnpj-gateway-instance"
    );

    await expect(
      cnpjGateway.consult("11222333000181"),
    ).rejects.toMatchObject({
      code: "SERVICO_CNPJ_INDISPONIVEL",
      message:
        "A consulta de CNPJ ainda não está disponível.",
    });
  });
});