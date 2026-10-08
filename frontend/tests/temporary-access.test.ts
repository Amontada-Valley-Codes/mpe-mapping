import { describe, it, expect, vi, afterEach } from "vitest";
import {
  mockLogin,
  mockMe,
  mockLoginForRole,
} from "@/features/auth/api/auth.mock";
import { ROLE_HOME } from "@/shared/config/routes";
import { gestorRegistrationSchema } from "@/features/registration/schemas/gestor-schema";
import { PLANS } from "@/shared/config/product";

describe("Acessos temporários", () => {
  it.each(["admin", "gestor", "empresa"] as const)(
    "autentica %s com destino próprio",
    async (role) => {
      const normal = await mockLogin(role + "@atlas.com", "123456");
      const shortcut = await mockLoginForRole(role);
      expect(shortcut).toEqual(normal);
      expect(await mockMe(normal.token)).toEqual(normal.user);
      expect(ROLE_HOME[normal.user.role]).toBe("/" + role + "/dashboard");
    },
  );
  it("normaliza o e-mail sem flexibilizar a senha", async () => {
    expect((await mockLogin(" GESTOR@ATLAS.COM ", "123456")).user.role).toBe(
      "gestor",
    );
    await expect(mockLogin("gestor@atlas.com", "123456 ")).rejects.toThrow();
  });
});
describe("Cadastro de gestor", () => {
  const valid = {
    responsavelNome: "Gestora de Teste",
    email: "gestora@example.com",
    senha: "AtlasDemo1!",
    confirmarSenha: "AtlasDemo1!",
    orgao: "Secretaria de Desenvolvimento",
    cargo: "Analista",
    municipio: "Fortaleza",
    uf: "ce",
  };
  it("valida dados institucionais e normaliza UF", () => {
    expect(gestorRegistrationSchema.parse(valid).uf).toBe("CE");
  });
  it.each([
    { orgao: "" },
    { cargo: "" },
    { municipio: "" },
    { uf: "C" },
    { confirmarSenha: "Diferente1!" },
  ])("rejeita dados incompletos ou senha divergente %j", (invalid) => {
    expect(
      gestorRegistrationSchema.safeParse({ ...valid, ...invalid }).success,
    ).toBe(false);
  });
});
describe("Planos", () => {
  it("mantém valores independentes por perfil", () => {
    expect(
      PLANS.map(({ role, monthlyPrice }) => ({ role, monthlyPrice })),
    ).toEqual([
      { role: "gestor", monthlyPrice: 50 },
      { role: "empresa", monthlyPrice: 30 },
    ]);
  });
});
describe("Mock em produção", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });
  it("aceita habilitação explícita no build de produção", async () => {
    vi.resetModules();
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_USE_MOCK_AUTH", "true");
    vi.stubEnv("NEXT_PUBLIC_USE_MOCK_REGISTRATION", "true");
    const { env } = await import("@/shared/config/env");
    expect(env.USE_MOCK_AUTH).toBe(true);
    expect(env.NODE_ENV).toBe("production");
  });
  it("permite desativar a camada temporária pelas flags", async () => {
    vi.resetModules();
    vi.stubEnv("NEXT_PUBLIC_USE_MOCK_AUTH", "false");
    vi.stubEnv("NEXT_PUBLIC_USE_MOCK_REGISTRATION", "false");
    const { env } = await import("@/shared/config/env");
    expect(env.USE_MOCK_AUTH).toBe(false);
    expect(env.USE_MOCK_REGISTRATION).toBe(false);
  });
});
