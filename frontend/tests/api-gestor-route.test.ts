import { describe, expect, it, vi } from "vitest";

const orgaos = vi.fn(async (f: unknown) => ({ ok: true, data: [f] }));
vi.mock("@/features/analytics/api/loaders", () => ({ loaders: { orgaos } }));

const { GET } = await import("@/app/api/gestor/[tipo]/route");
const chamar = (tipo: string, query = "") =>
  GET(new Request(`http://x/api/gestor/${tipo}${query}`), {
    params: Promise.resolve({ tipo }),
  });

describe("GET /api/gestor/[tipo]", () => {
  it("repassa os filtros validados para a análise", async () => {
    const res = await chamar("orgaos", "?municipio=004&de=2026&ate=2026");
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("private, no-store");
    expect(await res.json()).toEqual({
      ok: true,
      data: [{ municipality: "004", startYear: 2026, endYear: 2026 }],
    });
  });

  it("recusa análise fora da lista, inclusive nomes do Object", async () => {
    for (const tipo of ["nao-existe", "constructor", "__proto__"])
      expect((await chamar(tipo)).status).toBe(404);
  });

  it("recusa ano inválido ou só um dos anos", async () => {
    expect((await chamar("orgaos", "?de=abc&ate=2026")).status).toBe(400);
    expect((await chamar("orgaos", "?de=2026")).status).toBe(400);
  });
});
