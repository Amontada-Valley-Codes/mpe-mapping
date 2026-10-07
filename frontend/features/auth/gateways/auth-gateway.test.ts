import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  HttpAuthGateway,
  MockAuthGateway,
} from "@/features/auth/gateways/auth-gateway";
import type { AuthUser } from "@/features/auth/types/auth";
import { ApiError } from "@/lib/api/client";

const mocks = vi.hoisted(() => ({
  apiFetch: vi.fn(),
}));

vi.mock("@/lib/api/client", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/api/client")>();

  return {
    ...original,
    apiFetch: mocks.apiFetch,
  };
});

const empresa: AuthUser = {
  id: "empresa-local",
  nome: "Empresa Assinante",
  email: "empresa@atlas.local",
  perfil: "EMPRESA",
  status: "ATIVO",
  permissoes: ["DASHBOARD"],
};

describe("HttpAuthGateway", () => {
  beforeEach(() => {
    mocks.apiFetch.mockReset();
  });

  it("envia login sem token CSRF e retorna o usuário", async () => {
    mocks.apiFetch.mockResolvedValue({
      user: empresa,
    });

    const gateway = new HttpAuthGateway();
    const input = {
      email: "empresa@atlas.local",
      password: "Atlas123!",
    };

    await expect(gateway.login(input)).resolves.toEqual(empresa);

    expect(mocks.apiFetch).toHaveBeenCalledWith("/auth/login", {
      method: "POST",
      csrf: false,
      body: JSON.stringify(input),
    });
  });

  it("restaura a sessão usando /auth/me", async () => {
    mocks.apiFetch.mockResolvedValue(empresa);

    const gateway = new HttpAuthGateway();

    await expect(gateway.me()).resolves.toEqual(empresa);

    expect(mocks.apiFetch).toHaveBeenCalledWith("/auth/me");
  });

  it("realiza logout pela API", async () => {
    mocks.apiFetch.mockResolvedValue(undefined);

    const gateway = new HttpAuthGateway();

    await expect(gateway.logout()).resolves.toBeUndefined();

    expect(mocks.apiFetch).toHaveBeenCalledWith("/auth/logout", {
      method: "POST",
    });
  });
});

describe("MockAuthGateway", () => {
  it("normaliza o e-mail antes do login", async () => {
    const gateway = new MockAuthGateway();

    const user = await gateway.login({
      email: "  EMPRESA@ATLAS.LOCAL ",
      password: "Atlas123!",
    });

    expect(user.perfil).toBe("EMPRESA");
    expect(user.status).toBe("ATIVO");
  });

  it("retorna mensagem genérica para senha inválida", async () => {
    const gateway = new MockAuthGateway();

    const request = gateway.login({
      email: "empresa@atlas.local",
      password: "senha-incorreta",
    });

    await expect(request).rejects.toMatchObject({
      status: 401,
      code: "CREDENCIAIS_INVALIDAS",
      message: "E-mail ou senha inválidos.",
    } satisfies Partial<ApiError>);
  });

  it("retorna mensagem genérica para e-mail inexistente", async () => {
    const gateway = new MockAuthGateway();

    const request = gateway.login({
      email: "naoexiste@atlas.local",
      password: "Atlas123!",
    });

    await expect(request).rejects.toMatchObject({
      status: 401,
      code: "CREDENCIAIS_INVALIDAS",
      message: "E-mail ou senha inválidos.",
    } satisfies Partial<ApiError>);
  });

  it("simula restauração e encerramento da sessão", async () => {
    const gateway = new MockAuthGateway();

    await expect(gateway.me()).rejects.toMatchObject({
      status: 401,
      code: "NAO_AUTENTICADO",
    });

    const authenticatedUser = await gateway.login({
      email: "empresa.pendente@atlas.local",
      password: "Atlas123!",
    });

    expect(authenticatedUser.status).toBe("PENDENTE");
    await expect(gateway.me()).resolves.toEqual(authenticatedUser);

    await gateway.logout();

    await expect(gateway.me()).rejects.toMatchObject({
      status: 401,
      code: "NAO_AUTENTICADO",
    });
  });
});

describe("proteção da autenticação mock", () => {
  it("impede o uso do mock em produção", async () => {
    vi.resetModules();
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_USE_MOCK_AUTH", "true");

    await expect(
      import("@/features/auth/gateways/auth-gateway"),
    ).rejects.toThrow(
      "A autenticação simulada não pode ser usada em produção.",
    );
  });
});
