import { describe, expect, it } from "vitest";
import {
  diagnosticsSchema,
  groupOrigin,
  inPeriod,
  localShare,
  originKindSchema,
  originSchema,
  qualitySummary,
  qualityValue,
  rankInState,
  sameName,
  sizeShares,
  titleCase,
  topCities,
  yearLabel,
} from "@/features/analytics/gestor-contracts";

const origin = originSchema.parse({
  data: [
    { ibge_empresa: "2304400", municipio_empresa: "FORTALEZA", uf_empresa: "CE", valor_pago: 900, qtd_fornecedores: 44, percentual_valor: 90 },
    { ibge_empresa: "2301109", municipio_empresa: "AQUIRAZ", uf_empresa: "CE", valor_pago: 10, qtd_fornecedores: 9, percentual_valor: 1 },
    { ibge_empresa: null, municipio_empresa: "SÃO JOSÉ DE MIPIBU", uf_empresa: "RN", valor_pago: 80, qtd_fornecedores: 1, percentual_valor: 8 },
    { ibge_empresa: null, municipio_empresa: null, uf_empresa: null, valor_pago: 10, qtd_fornecedores: 0, percentual_valor: 1 },
  ],
});

// Como a API devolve /analise/origem: LOCAL decidido pelo código IBGE.
const kinds = originKindSchema.parse({
  data: [
    { origem: "LOCAL", valor_pago: 10, percentual_valor: 1, qtd_pagamentos: 3, qtd_fornecedores: 9 },
    { origem: "CEARÁ", valor_pago: 900, percentual_valor: 90, qtd_pagamentos: 30, qtd_fornecedores: 44 },
    { origem: "OUTRA UF", valor_pago: 80, percentual_valor: 8, qtd_pagamentos: 2, qtd_fornecedores: 1 },
    { origem: "NÃO INFORMADO", valor_pago: 10, percentual_valor: 1, qtd_pagamentos: 1, qtd_fornecedores: 0 },
  ],
});

describe("Origem dos fornecedores", () => {
  it("separa o próprio município, o resto do Ceará, outros estados e não informado", () => {
    const groups = groupOrigin(kinds, "Aquiraz");
    expect(groups.map((g) => [g.key, g.value])).toEqual([
      ["local", 10],
      ["ceara", 900],
      ["fora", 80],
      ["ni", 10],
    ]);
    expect(groups[0].label).toBe("Em Aquiraz");
    expect(groups.reduce((s, g) => s + g.share, 0)).toBeCloseTo(100);
  });
  it("o local vem do serviço de dados, não do nome da cidade", () => {
    // Nome diferente do cadastro da Receita não zera o local.
    expect(groupOrigin(kinds, "Itapajé")[0]).toMatchObject({ key: "local", value: 10 });
  });
  it("com o município escolhido mas sem o nome ainda, não mostra o código", () => {
    expect(groupOrigin(kinds, undefined, true)[0].label).toBe("No próprio município");
  });
  it("sem município escolhido, o Ceará soma o local e não inventa o grupo local", () => {
    const groups = groupOrigin(kinds);
    expect(groups.map((g) => g.key)).toEqual(["ceara", "fora", "ni"]);
    expect(groups[0].value).toBe(910);
    expect(localShare(kinds)).toBeCloseTo(1);
  });
  it("sem valor, a parte local é nula, não zero", () => {
    expect(localShare([])).toBeNull();
  });
  it("posição no ranking do estado, com o mesmo denominador da lista", () => {
    expect(rankInState(origin, "Aquiraz")).toEqual({ position: 3, of: 3, share: 1 });
    expect(rankInState(origin, "Caucaia")).toBeNull();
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
      { indicador: "pagamentos no recorte", valor: 1000 },
      { indicador: "valor pago no recorte (R$)", valor: 2500000.5 },
      { indicador: "% do valor com porte desconhecido", valor: 4.7 },
      { indicador: "empresas com cadastro pendente", valor: 3 },
      { indicador: "meses carregados", valor: 12 },
      { indicador: "meses sem dados", valor: 1 },
      { indicador: "meses com falha", valor: 0 },
    ]);
    expect(q).toMatchObject({
      payments: 1000,
      paidValue: 2500000.5,
      unknownSizePct: 4.7,
      pendingCompanies: 3,
      monthsLoaded: 12,
      monthsNoData: 1,
      monthsFailed: 0,
    });
  });
  it("indicador sem base fica nulo e aparece como 'Sem dado'", () => {
    const rows = diagnosticsSchema.parse({
      data: [
        { indicador: "pagamentos no recorte", valor: null },
        { indicador: "% do valor com porte desconhecido", valor: 4.7 },
      ],
    });
    expect(rows[0].valor).toBeNull();
    expect(qualitySummary(rows).payments).toBeNull();
    expect(qualityValue(rows[0])).toBe("Sem dado");
    expect(qualityValue(rows[1])).toBe("4,7%");
  });
  it("escreve o período por extenso", () => {
    expect(inPeriod({ startYear: 2025, endYear: 2025 })).toBe("em 2025");
    expect(inPeriod({ startYear: 2025, endYear: 2026 })).toBe("de 2025 a 2026");
    expect(inPeriod({})).toBe("em todo o período disponível");
    expect(yearLabel(2026, new Date("2026-10-14"))).toBe("2026 (parcial)");
    expect(yearLabel(2025, new Date("2026-10-14"))).toBe("2025");
  });
});
