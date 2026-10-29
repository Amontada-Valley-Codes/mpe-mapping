import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ access: vi.fn(), http: vi.fn() }));
vi.mock("@/features/billing/server/gestor-access", () => ({
  getGestorAccess: mocks.access,
}));
vi.mock("@/shared/lib/http", () => ({
  http: mocks.http,
  isNotFound: (e: unknown) => (e as { status?: number })?.status === 404,
}));
import {
  getPremiumMonthly,
  getPremiumTerritory,
} from "@/features/analytics/api/premium";
import { analyticsCsv } from "@/features/analytics/export-csv";
beforeEach(() => vi.clearAllMocks());
describe("Análises premium", () => {
  it("recusa não assinantes antes de consultar a API", async () => {
    mocks.access.mockResolvedValue({ premium: false, simulated: false });
    expect(await getPremiumMonthly({ municipality: "" })).toMatchObject({
      ok: false,
    });
    expect(await getPremiumTerritory({ municipality: "" })).toMatchObject({
      ok: false,
    });
    expect(mocks.http).not.toHaveBeenCalled();
  });
  it("envia o intervalo de anos somente nas rotas existentes", async () => {
    mocks.access.mockResolvedValue({ premium: true, simulated: true });
    mocks.http.mockResolvedValue({ data: [] });
    await getPremiumMonthly({
      municipality: "013",
      startYear: 2024,
      endYear: 2025,
    });
    expect(mocks.http).toHaveBeenCalledWith(
      "/dashboard/analise/mensal?municipio_codigo=013&ano_inicio=2024&ano_fim=2025",
    );
  });
  it("não envia intervalos invertidos nem inventa dados na falha", async () => {
    mocks.access.mockResolvedValue({ premium: true, simulated: true });
    expect(
      await getPremiumMonthly({
        municipality: "",
        startYear: 2026,
        endYear: 2025,
      }),
    ).toMatchObject({ ok: false });
    expect(mocks.http).not.toHaveBeenCalled();
    mocks.http.mockRejectedValue(new Error("Timeout"));
    expect(await getPremiumTerritory({ municipality: "" })).toMatchObject({
      ok: false,
    });
  });
  it("trata 404 (recorte sem despesa) como lista vazia, não como erro", async () => {
    mocks.access.mockResolvedValue({ premium: true, simulated: true });
    mocks.http.mockRejectedValue(Object.assign(new Error("sem despesa"), { status: 404 }));
    expect(await getPremiumMonthly({ municipality: "999" })).toEqual({
      ok: true,
      data: [],
    });
    expect(await getPremiumTerritory({ municipality: "999" })).toEqual({
      ok: true,
      data: [],
    });
  });
  it("exporta as séries mensais e territoriais com unidades e período", () => {
    const csv = analyticsCsv(
      { municipality: "013", startYear: 2024, endYear: 2025 },
      [],
      [],
      {
        monthly: [
          {
            mes: "2024-01",
            valor_total: 100,
            percentual_financeiro: 20,
          },
        ],
        territory: [
          {
            codigo_municipio: "013",
            valor_total: 100,
            percentual_financeiro: 20,
          },
        ],
      },
    );
    expect(csv).toContain('"Evolução mensal"');
    expect(csv).toContain('"2024-01";"100,00"');
    expect(csv).toContain('"Distribuição territorial"');
    expect(csv).toContain('"2024 a 2025"');
  });
});
