import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ access: vi.fn(), http: vi.fn() }));
vi.mock("@/features/billing/server/gestor-access", () => ({
  getGestorAccess: mocks.access,
}));
vi.mock("@/shared/lib/http", () => ({ http: mocks.http }));
import { getMunicipalComparison } from "@/features/analytics/api/comparison";
import { exportMunicipalComparison } from "@/features/analytics/api/export-comparison";
import {
  comparisonInputSchema,
  comparisonRows,
  overviewPoints,
  type ComparisonInput,
  type ComparisonResult,
} from "@/features/analytics/comparison-contracts";
import { comparisonCsv } from "@/features/analytics/comparison-csv";
const input: ComparisonInput = {
  municipalities: ["013", "014"],
  period: { municipality: "013", startYear: 2024, endYear: 2025 },
};
beforeEach(() => {
  vi.clearAllMocks();
  mocks.access.mockResolvedValue({ premium: true });
});
describe("Comparação municipal", () => {
  it("rejeita menos de 2, mais de 4, duplicados e intervalos invertidos", () => {
    for (const municipalities of [
      [],
      ["013"],
      ["013", "013"],
      ["1", "2", "3", "4", "5"],
    ])
      expect(
        comparisonInputSchema.safeParse({ ...input, municipalities }).success,
      ).toBe(false);
    expect(
      comparisonInputSchema.safeParse({
        ...input,
        period: { municipality: "", startYear: 2025, endYear: 2024 },
      }).success,
    ).toBe(false);
    expect(
      comparisonInputSchema.safeParse({
        ...input,
        municipalities: ["1", "2", "3", "4"],
      }).success,
    ).toBe(true);
  });
  it("verifica assinatura antes de consultar ou exportar", async () => {
    mocks.access.mockResolvedValue({ premium: false });
    expect(await getMunicipalComparison("overview", input)).toMatchObject({
      ok: false,
    });
    expect(await exportMunicipalComparison("overview", input)).toMatchObject({
      ok: false,
    });
    expect(mocks.http).not.toHaveBeenCalled();
  });
  it("não aceita comparação em Diagnóstico ou Territorial", async () => {
    expect(
      await getMunicipalComparison(
        // @ts-expect-error runtime request
        "diagnostics",
        input,
      ),
    ).toMatchObject({ ok: false });
    expect(
      await getMunicipalComparison("overview", {
        ...input,
        municipalities: ["1", "2", "3", "4", "5"],
      }),
    ).toMatchObject({ ok: false });
    expect(mocks.http).not.toHaveBeenCalled();
  });
  it("consulta separadamente cada código mantendo exatamente o mesmo período", async () => {
    mocks.http.mockResolvedValue({ data: [] });
    const result = await getMunicipalComparison("origin", input);
    expect(result.ok).toBe(true);
    expect(mocks.http.mock.calls.map(([path]) => path).sort()).toEqual([
      "/dashboard/analise/origem-municipio?municipio_codigo=013&ano_inicio=2024&ano_fim=2025",
      "/dashboard/analise/origem-municipio?municipio_codigo=014&ano_inicio=2024&ano_fim=2025",
    ]);
  });
  it("preserva valores por porte e não deriva MPE, totais ou percentuais", () => {
    const points = overviewPoints(
      [
        { label: "ME", value: 10 },
        { label: "EPP", value: 20 },
        { label: "DEMAIS", value: 80 },
      ],
      [{ label: "ME", value: 2 }],
    );
    expect(points[0].values["ME.value"]).toBe(10);
    expect(points[0].values["EPP.value"]).toBe(20);
    expect(points[0].values["ME.companies"]).toBe(2);
    expect(points[0].values["EPP.companies"]).toBeNull();
    expect(points[0].values["Outros.value"]).toBeNull();
    expect(points[0].values).not.toHaveProperty("mpeValue");
    expect(points[0].values).not.toHaveProperty("financialShare");
  });
  it("preserva o vínculo município / resposta mesmo com falha parcial", async () => {
    mocks.http.mockImplementation(async (path: string) => {
      if (path.includes("014")) throw new Error("502");
      return {
        data: [
          {
            municipio: "FORTALEZA",
            uf: "CE",
            valor_total: 12,
            percentual_financeiro: 30,
          },
        ],
      };
    });
    const result = await getMunicipalComparison("origin", input);
    expect(result).toMatchObject({
      ok: true,
      data: [
        {
          ok: true,
          municipality: "013",
          points: [
            { category: "FORTALEZA / CE", values: { value: 12, share: 30 } },
          ],
        },
        { ok: false, municipality: "014" },
      ],
    });
    expect(await exportMunicipalComparison("origin", input)).toMatchObject({
      ok: false,
    });
  });
  it("alinha meses sem converter valores ausentes em zero", () => {
    const results: ComparisonResult[] = [
      {
        ok: true,
        municipality: "013",
        points: [
          { category: "2024-01", values: { monthlyValue: 10 } },
          { category: "2024-03", values: { monthlyValue: 30 } },
        ],
      },
      {
        ok: true,
        municipality: "014",
        points: [{ category: "2024-02", values: { monthlyValue: 20 } }],
      },
    ];
    expect(comparisonRows(results, "monthlyValue", "evolution")).toEqual([
      { category: "2024-01", "013": 10, "014": null },
      { category: "2024-02", "013": null, "014": 20 },
      { category: "2024-03", "013": 30, "014": null },
    ]);
  });
  it("valida categorias de natureza sem misturar municípios ou unidades", async () => {
    mocks.http.mockResolvedValue({
      data: [
        {
          codigo_natureza: "39",
          descricao_natureza: "Serviços",
          valor_total: 150,
          percentual_total: 25,
        },
      ],
    });
    const result = await getMunicipalComparison("nature", input);
    expect(result).toMatchObject({
      ok: true,
      data: [
        {
          municipality: "013",
          points: [
            { category: "39 · Serviços", values: { value: 150, share: 25 } },
          ],
        },
        { municipality: "014" },
      ],
    });
  });
  it("exporta municípios, período, unidades e ausência com CSV seguro", () => {
    const csv = comparisonCsv("origin", input, [
      {
        ok: true,
        municipality: "013",
        points: [{ category: "=1+1", values: { value: 12.5, share: null } }],
      },
    ]);
    expect(csv).toContain("2024 a 2025");
    expect(csv).toContain("013, 014");
    expect(csv).toContain("'=1+1");
    expect(csv).toContain("12,5");
    expect(csv).toContain("Sem dados");
    expect(csv).toContain("BRL");
  });
  it("não produz arquivo vazio", async () => {
    mocks.http.mockResolvedValue({ data: [] });
    expect(await exportMunicipalComparison("origin", input)).toMatchObject({
      ok: false,
    });
  });
});

it("não cria meses ausentes nas respostas", () => {
  const data: ComparisonResult[] = [
    {
      ok: true,
      municipality: "013",
      points: [
        { category: "2024-01", values: { monthlyValue: 1 } },
        { category: "2024-03", values: { monthlyValue: 3 } },
      ],
    },
    { ok: true, municipality: "014", points: [] },
  ];
  expect(
    comparisonRows(data, "monthlyValue", "evolution").map(
      (row) => row.category,
    ),
  ).toEqual(["2024-01", "2024-03"]);
});
