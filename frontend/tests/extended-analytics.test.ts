import { beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
const mocks = vi.hoisted(() => ({ access: vi.fn(), http: vi.fn() }));
vi.mock("@/features/billing/server/gestor-access", () => ({
  getGestorAccess: mocks.access,
}));
vi.mock("@/shared/lib/http", () => ({ http: mocks.http }));
vi.mock("@/features/auth/server/session", () => ({ getSession: vi.fn() }));
import { getPremiumResource } from "@/features/analytics/api/extended";
import { exportPremiumSection } from "@/features/analytics/api/export-section";
import {
  extendedChartSchema,
  analysisSchema,
} from "@/features/analytics/extended-contracts";
import { sectionCsv } from "@/features/analytics/section-csv";
import { resources } from "@/features/analytics/premium-catalog";
beforeEach(() => {
  vi.clearAllMocks();
  mocks.access.mockResolvedValue({ premium: true });
});
describe("Novas análises do Gestor", () => {
  it("recusa acesso antes de consultar qualquer recurso ou exportar", async () => {
    mocks.access.mockResolvedValue({ premium: false });
    expect(
      await getPremiumResource("general", { municipality: "" }),
    ).toMatchObject({ ok: false });
    expect(
      await exportPremiumSection("origin", { municipality: "" }),
    ).toMatchObject({ ok: false, premiumRequired: true });
    expect(mocks.http).not.toHaveBeenCalled();
  });
  it("rejeita recursos arbitrários e filtros invertidos", async () => {
    expect(
      // @ts-expect-error malicious runtime input
      await getPremiumResource("../auth", { municipality: "" }),
    ).toMatchObject({ ok: false });
    expect(
      await getPremiumResource("general", {
        municipality: "",
        startYear: 2025,
        endYear: 2024,
      }),
    ).toMatchObject({ ok: false });
    expect(mocks.http).not.toHaveBeenCalled();
  });
  it("envia os filtros para a rota de origem confirmada", async () => {
    mocks.http.mockResolvedValue({ data: [] });
    expect(
      await getPremiumResource("originSize", {
        municipality: "013",
        startYear: 2024,
        endYear: 2025,
      }),
    ).toMatchObject({ ok: true });
    expect(mocks.http).toHaveBeenCalledWith(
      "/dashboard/analise/origem-por-porte?municipio_codigo=013&ano_inicio=2024&ano_fim=2025",
    );
  });
  it("não converte falhas de transporte ou respostas incompatíveis em dados vazios", async () => {
    mocks.http.mockRejectedValueOnce(new Error("502"));
    expect(
      await getPremiumResource("annual", { municipality: "" }),
    ).toMatchObject({ ok: false });
    mocks.http.mockResolvedValueOnce({ unexpected: [] });
    expect(
      await getPremiumResource("diagnostics", { municipality: "" }),
    ).toMatchObject({ ok: false });
    expect(analysisSchema.parse({ data: [] })).toEqual([]);
  });
  it("lê o formato binário de uma resposta real já capturada", () => {
    const payload = JSON.parse(
      readFileSync("docs/public-graficos-valor-por-porte.json", "utf8"),
    );
    const result = extendedChartSchema.parse(payload);
    expect(result.series[0].points.length).toBe(4);
    expect(
      result.series[0].points.find((p) => p.label === "ME")?.value,
    ).toBeGreaterThan(0);
  });
  it("preserva negativos, lacunas e séries independentes sem somar ou interpolar anos", () => {
    const result = extendedChartSchema.parse({
      data: {
        data: [
          {
            type: "scatter",
            name: "Crescimento",
            x: [2023, 2024, 2025],
            y: [null, -10, 12],
          },
          { type: "bar", orientation: "h", x: [4], y: ["Local"] },
        ],
      },
    });
    expect(result.series[0].points.map((p) => p.value)).toEqual([
      null,
      -10,
      12,
    ]);
    expect(result.series[1].points).toEqual([{ label: "Local", value: 4 }]);
    expect(() =>
      extendedChartSchema.parse({
        data: { data: [{ type: "bar", x: ["a"], y: [1, 2] }] },
      }),
    ).toThrow();
  });
  it("exporta apenas a seção e bloqueia exportação parcial se uma rota falhar", async () => {
    mocks.http.mockResolvedValue({ data: [{ indicador: "itens", valor: 1 }] });
    expect(
      await exportPremiumSection("diagnostics", { municipality: "013" }),
    ).toMatchObject({ ok: true });
    expect(mocks.http).toHaveBeenCalledTimes(1);
    mocks.http.mockRejectedValue(new Error("502"));
    expect(
      await exportPremiumSection("nature", { municipality: "013" }),
    ).toMatchObject({ ok: false });
  });
  it("preserva escopo, ausência e proteção contra fórmulas no CSV", () => {
    const csv = sectionCsv(
      "diagnostics",
      { municipality: "013", startYear: 2024, endYear: 2025 },
      [
        {
          id: "diagnostics",
          data: {
            kind: "analysis",
            value: { campo: "=1+1", ausente: null, valor: 12.5 },
          },
        },
      ],
    );
    expect(csv).toContain("2024 a 2025");
    expect(csv).toContain("'=1+1");
    expect(csv).toContain("Não informado");
    expect(csv).toContain("12,5");
  });
  it("contém somente os 22 recursos adicionais confirmados", () => {
    expect(Object.keys(resources)).toHaveLength(22);
  });
});

it("valida todas as respostas reais capturadas e preserva a lacuna do crescimento", () => {
  for (const name of readdirSync("docs/backend-samples")) {
    const payload = JSON.parse(
      readFileSync("docs/backend-samples/" + name, "utf8"),
    );
    if (name.startsWith("graficos")) {
      const chart = extendedChartSchema.parse(payload);
      if (name === "graficos-crescimento-mpe.json")
        expect(chart.series[0].points[0].value).toBeNull();
    } else analysisSchema.parse(payload);
  }
});
