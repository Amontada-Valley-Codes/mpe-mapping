import { describe, it, expect } from "vitest";
import {
  isValidCnpj,
  responsibleStepSchema,
  cnaesStepSchema,
} from "@/features/registration/schemas/registration-schemas";
import { aggregateContracts, filterContracts } from "@/features/analytics/lib";
import { contractFixtures } from "@/features/analytics/fixtures";
import { mockMe, mockLogin } from "@/features/auth/api/auth.mock";
import { NAV } from "@/shared/config/navigation";
describe("Cadastro empresarial", () => {
  it("aceita CNPJ com dígitos verificadores corretos", () =>
    expect(isValidCnpj("11.222.333/0001-81")).toBe(true));
  it("rejeita CNPJ repetido ou com dígito alterado", () => {
    expect(isValidCnpj("00.000.000/0000-00")).toBe(false);
    expect(isValidCnpj("11.222.333/0001-80")).toBe(false);
  });
  it("rejeita senhas divergentes", () =>
    expect(
      responsibleStepSchema.safeParse({
        responsavelNome: "Pessoa Exemplo",
        email: "pessoa@example.com",
        senha: "AtlasDemo1!",
        confirmarSenha: "OutraSenha1!",
      }).success,
    ).toBe(false));
  it("rejeita CNAEs duplicados", () =>
    expect(
      cnaesStepSchema.safeParse({ cnaes: ["6201501", "6201501"] }).success,
    ).toBe(false));
});
describe("Recortes analíticos", () => {
  it("combina ano, estado, município e porte", () => {
    const rows = filterContracts(contractFixtures, {
      year: "2026",
      state: "MG",
      city: "Belo Horizonte",
      size: "ME",
    });
    expect(rows.length).toBeGreaterThan(0);
    expect(
      rows.every(
        (r) =>
          r.year === 2026 &&
          r.state === "MG" &&
          r.city === "Belo Horizonte" &&
          r.size === "ME",
      ),
    ).toBe(true);
  });
  it("preserva o total entre distribuições", () => {
    const a = aggregateContracts(contractFixtures);
    expect(a.bySize.reduce((s, r) => s + r.value, 0)).toBe(a.total);
    expect(a.cities.reduce((s, r) => s + r.value, 0)).toBe(a.total);
    expect(a.monthly.reduce((s, r) => s + r.value, 0)).toBe(a.total);
  });
  it("retorna vazio em um recorte incompatível", () =>
    expect(
      filterContracts(contractFixtures, {
        year: "2026",
        state: "MG",
        city: "Curitiba",
        size: "",
      }),
    ).toEqual([]));
  it("lida com ausência de dados sem valores inválidos", () => {
    const a = aggregateContracts([]);
    expect(a.total).toBe(0);
    expect(a.companies).toBe(0);
    expect(a.monthly.every((m) => m.value === 0)).toBe(true);
  });
});
describe("Sessões demonstrativas e papéis", () => {
  it("exige o formato completo do token", async () => {
    await expect(mockMe("1")).rejects.toThrow();
    await expect(mockMe("mock.1.extra")).rejects.toThrow();
  });
  it("não retorna senha na sessão", async () => {
    const response = await mockLogin("empresa@atlas.com", "123456");
    expect(response.user.role).toBe("empresa");
    expect(response.user).not.toHaveProperty("senha");
  });
  it("rejeita credenciais inválidas", async () => {
    await expect(mockLogin("admin@atlas.com", "incorreta")).rejects.toThrow();
  });
  it("mantém somente três perfis e rotas próprias", () => {
    expect(Object.keys(NAV).sort()).toEqual(["admin", "empresa", "gestor"]);
    for (const [role, items] of Object.entries(NAV))
      expect(items.every((i) => i.href.startsWith("/" + role + "/"))).toBe(
        true,
      );
  });
});
