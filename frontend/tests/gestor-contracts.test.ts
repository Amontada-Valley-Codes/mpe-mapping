import { describe, expect, it } from "vitest";
import {
  groupOrigin,
  inPeriod,
  originSchema,
  qualitySummary,
  sameName,
  sizeShares,
  titleCase,
  topCities,
  yearLabel,
} from "@/features/analytics/gestor-contracts";

const origin = originSchema.parse({
  data: [
    { municipio: "FORTALEZA", uf: "CE", valor_total: 900, quantidade_empresas: 44, percentual_financeiro: 90 },
    { municipio: "AQUIRAZ", uf: "CE", valor_total: 10, quantidade_empresas: 9, percentual_financeiro: 1 },
    { municipio: "SÃO JOSÉ DE MIPIBU", uf: "RN", valor_total: 80, quantidade_empresas: 1, percentual_financeiro: 8 },
    { municipio: null, uf: null, valor_total: 10, quantidade_empresas: 0, percentual_financeiro: 1 },
  ],
});

describe("Origem dos fornecedores", () => {
  it("separa o próprio município, o resto do Ceará, outros estados e não informado", () => {
    const groups = groupOrigin(origin, "Aquiraz");
    expect(groups.map((g) => [g.key, g.value])).toEqual([
      ["local", 10],
      ["ceara", 900],
      ["fora", 80],
      ["ni", 10],
    ]);
    expect(groups.reduce((s, g) => s + g.share, 0)).toBeCloseTo(100);
  });
  it("sem município escolhido não inventa o grupo local", () => {
    expect(groupOrigin(origin).map((g) => g.key)).toEqual(["ceara", "fora", "ni"]);
  });
  it("lista as cidades sem o local não informado", () => {
    const top = topCities(origin, 2);
    expect(top.total).toBe(3);
    expect(top.rows.map((r) => r.name)).toEqual(["Fortaleza (CE)", "São José de Mipibu (RN)"]);
  });
  it("compara nomes sem acento e sem caixa", () => {
    expect(sameName("EUSÉBIO", "Eusebio")).toBe(true);
    expect(titleCase("SÃO JOSÉ DE MIPIBU")).toBe("São José de Mipibu");
  });
});

describe("Porte", () => {
  it("calcula o % de cada porte sem somar ME com EPP", () => {
    const rows = sizeShares(
      [
        { label: "ME", value: 25 },
        { label: "EPP", value: 25 },
        { label: "DEMAIS", value: 50 },
      ],
      [{ label: "ME", value: 3 }],
    );
    expect(rows.map((r) => r.share)).toEqual([25, 25, 50]);
    expect(rows[0].companies).toBe(3);
    expect(rows.some((r) => r.label === "MPE")).toBe(false);
  });
});

describe("Qualidade e textos", () => {
  it("lê os indicadores da fonte pelo nome", () => {
    const q = qualitySummary([
      { indicador: "itens na tabela original", valor: 20862 },
      { indicador: "itens após filtros", valor: 1000 },
      { indicador: "itens sem valor_vencedor", valor: 0 },
      { indicador: "itens sem data_licitacao", valor: 0 },
      { indicador: "itens sem classificação de empresa", valor: 47 },
    ]);
    expect(q).toMatchObject({ original: 20862, analyzed: 1000, noSize: 47, noValue: 0, noDate: 0 });
  });
  it("escreve o período por extenso", () => {
    expect(inPeriod({ startYear: 2025, endYear: 2025 })).toBe("em 2025");
    expect(inPeriod({ startYear: 2025, endYear: 2026 })).toBe("de 2025 a 2026");
    expect(inPeriod({})).toBe("em todo o período disponível");
    expect(yearLabel(2026, new Date("2026-10-14"))).toBe("2026 (parcial)");
    expect(yearLabel(2025, new Date("2026-10-14"))).toBe("2025");
  });
});
