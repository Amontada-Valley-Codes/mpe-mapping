import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ http: vi.fn(), env: { USE_MOCK_AUTH: false } }));
vi.mock("@/shared/lib/http", async (original) => ({
  ...(await original<typeof import("@/shared/lib/http")>()),
  http: mocks.http,
}));
vi.mock("@/features/auth/server/session", () => ({
  requireRole: vi.fn(async () => ({ id: "u1", role: "empresa" })),
}));
vi.mock("@/shared/config/env", () => ({ env: mocks.env }));
import { getPainelLicitacoes } from "@/features/oportunidades/painel";

const modalidade = (nome: string | null, quantidade: number) => ({
  modalidade_nome: nome,
  quantidade_licitacoes: quantidade,
  valor_estimado: quantidade * 1000,
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.env.USE_MOCK_AUTH = false;
});

describe("Panorama das licitações do PNCP no Início da empresa", () => {
  it("junta KPIs e as 5 modalidades com mais licitações", async () => {
    mocks.http.mockImplementation(async (url: string) =>
      url.includes("/kpis")
        ? {
            data: {
              total_licitacoes: 40,
              valor_estimado_total: 1_000_000,
              ticket_medio_estimado: 25_000,
              percentual_ate_80_mil: 62.5,
              prazo_medio_proposta_dias: null,
            },
          }
        : {
            data: [
              modalidade("Dispensa", 5),
              modalidade("Pregão - Eletrônico", 20),
              modalidade(null, 1),
              modalidade("Concorrência", 8),
              modalidade("Inexigibilidade", 3),
              modalidade("Credenciamento", 2),
            ],
          },
    );

    const p = await getPainelLicitacoes();

    expect(mocks.http.mock.calls.every(([u]) => String(u).includes("data_inicio="))).toBe(true);
    expect(p).toMatchObject({ total: 40, ateOitentaMil: 62.5, prazoMedioPropostaDias: null });
    expect(p.modalidades.map((m) => m.nome)).toEqual([
      "Pregão - Eletrônico",
      "Concorrência",
      "Dispensa",
      "Inexigibilidade",
      "Credenciamento",
    ]);
  });

  it("no modo de exemplo também lê os dados reais", async () => {
    mocks.env.USE_MOCK_AUTH = true;
    mocks.http.mockImplementation(async (url: string) =>
      url.includes("/kpis")
        ? { data: { total_licitacoes: 7, valor_estimado_total: null, ticket_medio_estimado: null, percentual_ate_80_mil: null, prazo_medio_proposta_dias: null } }
        : { data: [] },
    );
    const p = await getPainelLicitacoes();
    expect(mocks.http).toHaveBeenCalledTimes(2);
    expect(p.total).toBe(7);
  });
});
