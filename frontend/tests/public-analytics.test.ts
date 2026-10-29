import { beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import {
  publicQuery,
  publicFiltersSchema,
  valueChartSchema,
  companyChartSchema,
  selectSizeValue,
} from "@/features/analytics/public-contracts";
import { hasGestorPremium } from "@/features/billing/gestor-access";
import { analyticsCsv } from "@/features/analytics/export-csv";
import type { SessionUser } from "@/shared/types/auth";
const mocks = vi.hoisted(() => ({
  access: vi.fn(),
  values: vi.fn(),
  companies: vi.fn(),
}));
vi.mock("@/features/billing/server/gestor-access", () => ({
  getGestorAccess: mocks.access,
}));
vi.mock("@/features/analytics/api/public", () => ({
  getPublicSizeValues: mocks.values,
  getPublicSizeCompanies: mocks.companies,
}));
import { exportPublicAnalytics } from "@/features/analytics/api/export";
beforeEach(() => {
  vi.clearAllMocks();
});
describe("Contratos públicos confirmados", () => {
  it("preserva resposta vazia válida como ausência de dados", () => {
    expect(valueChartSchema.parse({ data: { data: [] } })).toEqual([]);
    expect(companyChartSchema.parse({ data: { data: [] } })).toEqual([]);
    expect(valueChartSchema.safeParse({}).success).toBe(false);
  });
  it("decodifica os vetores Plotly reais sem misturar empresas e valores", () => {
    const values = valueChartSchema.parse(
      JSON.parse(
        readFileSync("docs/public-graficos-valor-por-porte.json", "utf8"),
      ),
    );
    const companies = companyChartSchema.parse(
      JSON.parse(
        readFileSync("docs/public-graficos-empresas-por-porte.json", "utf8"),
      ),
    );
    expect(companies).toEqual([
      { label: "DEMAIS", value: 819 },
      { label: "EPP", value: 724 },
      { label: "ME", value: 1901 },
      { label: "NÃO INFORMADO", value: 1 },
    ]);
    expect(selectSizeValue(companies, "ME")).toBe(1901);
    expect(selectSizeValue(values, "ME")).toBe(
      values.find((row) => row.label === "ME")?.value,
    );
  });
  it("não soma portes nem transforma ausência em zero", () => {
    const rows = [
      { label: "ME", value: 2 },
      { label: "EPP", value: 3 },
      { label: "DEMAIS", value: 5 },
    ];
    expect(selectSizeValue(rows, "ME")).toBe(2);
    expect(selectSizeValue(rows, "EPP")).toBe(3);
    expect(selectSizeValue(rows, "MPE")).toBeNull();
    expect(selectSizeValue(rows, "Outros")).toBeNull();
    expect(selectSizeValue([], "ME")).toBeNull();
    expect(selectSizeValue([{ label: "ME", value: 0 }], "ME")).toBe(0);
    expect(
      selectSizeValue(
        [
          { label: "ME", value: 1 },
          { label: "ME", value: 2 },
        ],
        "ME",
      ),
    ).toBeNull();
  });
  it("junta os traces por porte do gráfico em barras coloridas (API de pagamentos)", () => {
    const bar = (porte: string, y: number) => ({
      type: "bar",
      name: porte,
      orientation: "v",
      x: [porte],
      y: [y],
    });
    const traces = [bar("ME", 6000), bar("EPP", 90000), bar("DEMAIS", 70100)];
    expect(valueChartSchema.parse({ data: { data: traces } })).toEqual([
      { label: "ME", value: 6000 },
      { label: "EPP", value: 90000 },
      { label: "DEMAIS", value: 70100 },
    ]);
    // empresas-por-porte deixou de ser pizza: agora é barra, e continua só com inteiros
    expect(
      companyChartSchema.parse({
        data: { data: [bar("ME", 2), bar("EPP", 1)] },
      }),
    ).toEqual([
      { label: "ME", value: 2 },
      { label: "EPP", value: 1 },
    ]);
    expect(
      companyChartSchema.safeParse({ data: { data: [bar("ME", 2.5)] } }).success,
    ).toBe(false);
  });
  it("rejeita vetores corrompidos e contagens fracionárias", () => {
    expect(
      valueChartSchema.safeParse({
        data: {
          data: [{ type: "bar", x: ["ME"], y: { dtype: "f8", bdata: "AA==" } }],
        },
      }).success,
    ).toBe(false);
    expect(
      companyChartSchema.safeParse({
        data: { data: [{ type: "pie", labels: ["ME"], values: [2.5] }] },
      }).success,
    ).toBe(false);
    expect(
      valueChartSchema.safeParse({
        data: { data: [{ type: "bar", x: ["ME"], y: [1, 2] }] },
      }).success,
    ).toBe(false);
  });
  it("envia intervalo ou todo período somente com parâmetros reais", () => {
    expect(
      publicQuery({ municipality: "013", startYear: 2024, endYear: 2025 }),
    ).toBe("municipio_codigo=013&ano_inicio=2024&ano_fim=2025");
    expect(publicQuery({ municipality: "" })).toBe("");
    expect(
      publicFiltersSchema.safeParse({ municipality: "", startYear: 2025 })
        .success,
    ).toBe(false);
    expect(
      publicFiltersSchema.safeParse({
        municipality: "",
        startYear: 2026,
        endYear: 2025,
      }).success,
    ).toBe(false);
  });
});
describe("Assinatura distinta do perfil", () => {
  const gestor: SessionUser = {
    id: "1",
    nome: "Teste",
    email: "teste@example.com",
    role: "gestor",
  };
  it("exige gestor e assinatura ativa; desconhecida não libera", () => {
    expect(hasGestorPremium(null, "active")).toBe(false);
    expect(hasGestorPremium(gestor, "inactive")).toBe(false);
    expect(hasGestorPremium(gestor, "unknown")).toBe(false);
    expect(hasGestorPremium({ ...gestor, role: "empresa" }, "active")).toBe(
      false,
    );
    expect(hasGestorPremium({ ...gestor, role: "admin" }, "active")).toBe(
      false,
    );
    expect(hasGestorPremium(gestor, "active")).toBe(true);
  });
  it("bloqueia exportação no servidor antes de consultar dados", async () => {
    mocks.access.mockResolvedValue({ premium: false, simulated: false });
    const result = await exportPublicAnalytics({ municipality: "" });
    expect(result).toMatchObject({ ok: false, premiumRequired: true });
    expect(result).not.toHaveProperty("csv");
    expect(mocks.values).not.toHaveBeenCalled();
    expect(mocks.companies).not.toHaveBeenCalled();
  });
  it("exporta apenas após verificação e com o recorte solicitado", async () => {
    mocks.access.mockResolvedValue({ premium: true, simulated: false });
    mocks.values.mockResolvedValue({
      ok: true,
      data: [
        { label: "ME", value: 500 },
        { label: "EPP", value: 900 },
      ],
    });
    mocks.companies.mockResolvedValue({
      ok: true,
      data: [{ label: "ME", value: 2 }],
    });
    const filters = { municipality: "013", startYear: 2024, endYear: 2025 };
    const result = await exportPublicAnalytics(filters);
    expect(mocks.values).toHaveBeenCalledWith(filters);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.csv).toContain('"2024 a 2025"');
      expect(result.csv).toContain('"EPP"');
    }
  });
  it("não cria arquivo parcial quando a fonte falha", async () => {
    mocks.access.mockResolvedValue({ premium: true, simulated: false });
    mocks.values.mockResolvedValue({ ok: false, message: "Timeout" });
    mocks.companies.mockResolvedValue({ ok: true, data: [] });
    expect(await exportPublicAnalytics({ municipality: "" })).toMatchObject({
      ok: false,
    });
  });
  it("escapa células que poderiam ser interpretadas como fórmulas", () => {
    const csv = analyticsCsv(
      { municipality: "" },
      [{ label: "=SUM(1;2)", value: 1 }],
      [],
    );
    expect(csv).toContain('"\'=SUM(1;2)"');
  });
});

it("preserva outros portes na exportação dos gráficos mesmo quando ME está ausente", async () => {
  mocks.access.mockResolvedValue({ premium: true });
  mocks.values.mockResolvedValue({
    ok: true,
    data: [{ label: "EPP", value: 100 }],
  });
  mocks.companies.mockResolvedValue({
    ok: true,
    data: [{ label: "DEMAIS", value: 3 }],
  });
  expect(
    await exportPublicAnalytics({
      municipality: "013",
      startYear: 2025,
      endYear: 2025,
    }),
  ).toMatchObject({ ok: true });
});
