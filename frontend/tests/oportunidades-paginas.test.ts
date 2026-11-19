import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ http: vi.fn(), env: { USE_MOCK_AUTH: false } }));
vi.mock("@/shared/lib/http", async (original) => ({
  ...(await original<typeof import("@/shared/lib/http")>()),
  http: mocks.http,
}));
vi.mock("@/features/auth/server/session", () => ({
  requireRole: vi.fn(async () => ({ id: "u1", role: "empresa" })),
  getToken: vi.fn(async () => "token"),
}));
vi.mock("@/shared/config/env", () => ({ env: mocks.env }));
vi.mock("server-only", () => ({}));
// Só a leitura importa aqui: cada licitação vira ela mesma.
vi.mock("@/features/oportunidades/pncp", () => ({
  fromPncp: (item: unknown) => item,
}));
import { getOpportunities } from "@/features/oportunidades/api";

const param = (url: unknown, nome: string) =>
  new URL(`http://x${String(url)}`).searchParams.get(nome);
const chamadas = () =>
  mocks.http.mock.calls.map(([u]) => `${param(u, "modalidade")}:${param(u, "pagina")}`);

beforeEach(() => {
  vi.clearAllMocks();
  mocks.env.USE_MOCK_AUTH = false;
});

describe("Lista de oportunidades do PNCP", () => {
  it("lê cada modalidade com disputa à parte e deixa a inexigibilidade (9) de fora", async () => {
    mocks.http.mockImplementation(async (url: string) => ({
      data: {
        // Pregão (6) tem 250: três páginas; as outras cabem numa.
        total: param(url, "modalidade") === "6" ? 250 : 30,
        licitacoes: [`m${param(url, "modalidade")}p${param(url, "pagina")}`],
      },
    }));

    const lista = await getOpportunities();

    expect(chamadas()).not.toContain("9:1");
    expect(chamadas().filter((c) => c.startsWith("6:")).sort()).toEqual(["6:1", "6:2", "6:3"]);
    expect(chamadas().filter((c) => c.startsWith("8:"))).toEqual(["8:1"]);
    expect(lista).toContain("m6p3");
    expect(String(mocks.http.mock.calls[0][0])).toContain("data_inicio=");
  });

  it("respeita o teto de páginas de cada modalidade", async () => {
    mocks.http.mockResolvedValue({ data: { total: 5000, licitacoes: [] } });
    await getOpportunities();
    const de = (m: string) => chamadas().filter((c) => c.startsWith(`${m}:`)).length;
    expect(de("6")).toBe(6);
    expect(de("8")).toBe(3);
    expect(de("4")).toBe(2);
  });

  it("no modo de exemplo também mostra as licitações reais", async () => {
    mocks.env.USE_MOCK_AUTH = true;
    mocks.http.mockResolvedValue({ data: { total: 1, licitacoes: ["real"] } });
    expect(await getOpportunities()).toContain("real");
  });
});
