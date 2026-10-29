import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  dashboardQuery,
  monthlySchema,
  municipalitiesSchema,
  participationSchema,
} from "@/features/analytics/contracts";
import {
  parseSession,
  readSessionCookies,
  SessionContractError,
} from "@/features/auth/api/contracts";
import { http, HttpError } from "@/shared/lib/http";
const jar = vi.hoisted(() => ({ get: vi.fn(), set: vi.fn(), delete: vi.fn() }));
vi.mock("@/features/billing/server/gestor-access", () => ({
  getGestorAccess: async () => ({ premium: true, simulated: false }),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: async () => jar }));
vi.mock("@/shared/config/env", () => ({
  env: {
    API_URL: "https://atlas.test/api/v1",
    USE_MOCK_AUTH: false,
    NODE_ENV: "production",
  },
}));
import { authApi } from "@/features/auth/api/auth.api";
import { getMonthly } from "@/features/analytics/api/live";

const fetchMock = vi.fn();
const user = { data: { id: "u-1", perfil: "GESTOR", status: "ATIVO" } };
function json(body: unknown, status = 200, cookies: string[] = []) {
  const headers = new Headers({ "Content-Type": "application/json" });
  cookies.forEach((cookie) => headers.append("Set-Cookie", cookie));
  return new Response(JSON.stringify(body), { status, headers });
}
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("fetch", fetchMock);
  jar.get.mockImplementation((name: string) => ({
    name,
    value: name === "access_token" ? "old-access" : "old-refresh",
  }));
});
describe("Contratos reais do Atlas", () => {
  it("envia um único ano nos dois limites sem filtros inexistentes", () => {
    expect(dashboardQuery({ year: 2025, municipality: "013" })).toBe(
      "ano_inicio=2025&ano_fim=2025&municipio_codigo=013",
    );
    expect(() => dashboardQuery({ year: 1899, municipality: "" })).toThrow();
  });
  it("preserva códigos municipais com zeros e não transforma IBGE no código da API", () => {
    const result = municipalitiesSchema.parse({
      data: {
        elements: [
          {
            codigo_municipio: "013",
            nome_municipio: "AQUIRAZ",
            codigo_municipio_ibge: "2301000",
          },
        ],
      },
    });
    expect(result.data.elements[0].codigo_municipio).toBe("013");
  });
  it("não transforma resposta inválida em total zero", () => {
    expect(monthlySchema.safeParse({}).success).toBe(false);
    expect(monthlySchema.parse({ data: [] }).data).toEqual([]);
  });
  it("soma os portes de cada mês e calcula o % do mês", () => {
    const { data } = monthlySchema.parse({
      data: [
        { ano_mes: "2025-02", porte: "ME", valor_pago: 10, valor_acumulado: 40 },
        { ano_mes: "2025-01", porte: "ME", valor_pago: 20, valor_acumulado: 30 },
        { ano_mes: "2025-01", porte: "DEMAIS", valor_pago: 10, valor_acumulado: 30 },
      ],
    });
    expect(data).toEqual([
      { mes: "2025-01", valor_total: 30, percentual_financeiro: 75 },
      { mes: "2025-02", valor_total: 10, percentual_financeiro: 25 },
    ]);
  });
  it("mantém ME e EPP separados, sem inventar MPE", () => {
    expect(
      participationSchema.parse({
        data: [
          { porte: "ME", valor_pago: 42, qtd_pagamentos: 2, percentual_valor: 100 },
        ],
      }).data[0],
    ).toMatchObject({ tipo_empresa: "ME", valor_total: 42, percentual_financeiro: 100 });
  });
  it("mapeia somente os três perfis confirmados pelo backend", () => {
    expect(parseSession(user).role).toBe("gestor");
    expect(parseSession({ data: { id: "a", perfil: "ADMIN" } }).role).toBe(
      "admin",
    );
    expect(parseSession({ data: { id: "e", perfil: "MPE" } }).role).toBe(
      "empresa",
    );
    expect(() =>
      parseSession({ data: { id: "x", perfil: "PUBLICO" } }),
    ).toThrow(SessionContractError);
    expect(() => parseSession({})).toThrow(SessionContractError);
  });
  it("ignora cookies fora da sessão", () => {
    const headers = new Headers();
    headers.append("Set-Cookie", "access_token=token; HttpOnly; Path=/");
    headers.append("Set-Cookie", "unrelated=value; Path=/");
    expect(readSessionCookies(headers)).toEqual({ access_token: "token" });
  });
});
describe("Transporte e sessão", () => {
  it("não envia Content-Type em GET e lê o envelope de erro", async () => {
    fetchMock.mockResolvedValueOnce(
      json({ error: { message: "Acesso negado" } }, 403),
    );
    await expect(http("/auth/me")).rejects.toMatchObject({
      status: 403,
      message: "Acesso negado",
    });
    expect(
      new Headers(fetchMock.mock.calls[0][1].headers).has("Content-Type"),
    ).toBe(false);
  });
  it("confirma /auth/me por cookie antes de persistir o login", async () => {
    fetchMock
      .mockResolvedValueOnce(
        json(user, 200, [
          "access_token=access; HttpOnly",
          "refresh_token=refresh; HttpOnly",
        ]),
      )
      .mockResolvedValueOnce(json(user));
    const result = await authApi.login("user@example.com", "test-password");
    expect(result.user.role).toBe("gestor");
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe("https://atlas.test/api/v1/auth/login");
    expect(JSON.parse(options.body)).toEqual({
      email: "user@example.com",
      senha: "test-password",
    });
    expect(new Headers(fetchMock.mock.calls[1][1].headers).get("Cookie")).toBe(
      "access_token=access",
    );
    expect(jar.set).toHaveBeenCalledWith(
      "access_token",
      "access",
      expect.objectContaining({ httpOnly: true, secure: true }),
    );
  });
  it("recusa sessão quando /auth/me retorna o objeto vazio observado no deploy", async () => {
    fetchMock
      .mockResolvedValueOnce(
        json(user, 200, ["access_token=access", "refresh_token=refresh"]),
      )
      .mockResolvedValueOnce(json({}));
    await expect(
      authApi.login("user@example.com", "test-password"),
    ).rejects.toBeInstanceOf(SessionContractError);
    expect(jar.set).not.toHaveBeenCalled();
  });
  it("não permite identidade divergente entre login e sessão", async () => {
    fetchMock
      .mockResolvedValueOnce(
        json(user, 200, ["access_token=access", "refresh_token=refresh"]),
      )
      .mockResolvedValueOnce(json({ data: { id: "other", perfil: "ADMIN" } }));
    await expect(
      authApi.login("user@example.com", "test-password"),
    ).rejects.toThrow(SessionContractError);
    expect(jar.set).not.toHaveBeenCalled();
  });
  it("renova tokens com CSRF e cookies e reconfirma o perfil", async () => {
    fetchMock
      .mockResolvedValueOnce(
        json({ data: { csrfToken: "csrf-test" } }, 200, [
          "_csrf=secret; HttpOnly",
        ]),
      )
      .mockResolvedValueOnce(
        json({ data: { message: "OK" } }, 200, [
          "access_token=new-access",
          "refresh_token=new-refresh",
        ]),
      )
      .mockResolvedValueOnce(json(user));
    expect((await authApi.refresh()).role).toBe("gestor");
    const headers = new Headers(fetchMock.mock.calls[1][1].headers);
    expect(headers.get("csrf-token")).toBe("csrf-test");
    expect(headers.get("Cookie")).toContain("_csrf=secret");
    expect(headers.get("Cookie")).toContain("refresh_token=old-refresh");
    expect(jar.set).toHaveBeenCalledWith(
      "refresh_token",
      "new-refresh",
      expect.anything(),
    );
  });
  it("revoga a sessão antes de remover cookies locais", async () => {
    fetchMock
      .mockResolvedValueOnce(
        json({ data: { csrfToken: "csrf-test" } }, 200, ["_csrf=secret"]),
      )
      .mockResolvedValueOnce(json({ data: { message: "OK" } }));
    await authApi.logout();
    expect(fetchMock.mock.calls[1][0]).toBe(
      "https://atlas.test/api/v1/auth/logout",
    );
    expect(jar.delete).toHaveBeenCalledWith("refresh_token");
  });
  it("mantém a sessão local se a revogação falhar para permitir nova tentativa", async () => {
    fetchMock
      .mockResolvedValueOnce(
        json({ data: { csrfToken: "csrf-test" } }, 200, ["_csrf=secret"]),
      )
      .mockResolvedValueOnce(json({ error: { message: "Indisponível" } }, 503));
    await expect(authApi.logout()).rejects.toBeInstanceOf(HttpError);
    expect(jar.delete).not.toHaveBeenCalled();
  });
  it("timeout analítico vira erro recuperável sem dados inventados", async () => {
    fetchMock.mockResolvedValueOnce(
      json({ error: { message: "Timeout" } }, 408),
    );
    const result = await getMonthly({ year: 2025, municipality: "" });
    expect(result).toMatchObject({ ok: false });
    expect(result).not.toHaveProperty("data");
  });
});
