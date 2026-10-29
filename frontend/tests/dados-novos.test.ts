import { describe, expect, it } from "vitest";
import {
  monthlySchema,
  participationSchema,
  territorySchema,
} from "@/features/analytics/contracts";
import {
  averageSchema,
  groupOrigin,
  natureSchema,
  originSchema,
} from "@/features/analytics/gestor-contracts";
import {
  companyChartSchema,
  valueChartSchema,
} from "@/features/analytics/public-contracts";

// Respostas no formato da API de dados nova (despesa paga), como o backend
// devolve: { data: <resposta> }.

describe("Formato novo da API de dados", () => {
  it("mensal: soma os portes de cada mês", () => {
    const r = monthlySchema.parse({
      data: [
        { ano_mes: "2025-01", porte: "ME", valor_pago: 10, valor_acumulado: 10 },
        { ano_mes: "2025-01", porte: "EPP", valor_pago: 30, valor_acumulado: 30 },
        { ano_mes: "2025-02", porte: "ME", valor_pago: 60, valor_acumulado: 70 },
      ],
    });
    expect(r.data.map((m) => [m.mes, m.valor_total])).toEqual([
      ["2025-01", 40],
      ["2025-02", 60],
    ]);
  });

  it("porte e município: valor_pago vira valor_total", () => {
    const portes = participationSchema.parse({
      data: [
        {
          porte: "ME",
          valor_pago: 100,
          qtd_pagamentos: 4,
          qtd_empenhos: 2,
          qtd_fornecedores: 3,
          percentual_valor: 25,
          percentual_fornecedores: 30,
        },
      ],
    });
    expect(portes.data[0]).toMatchObject({
      tipo_empresa: "ME",
      valor_total: 100,
      quantidade_itens: 4,
      quantidade_licitacoes: 2,
      percentual_financeiro: 25,
    });
    const municipios = territorySchema.parse({
      data: [
        {
          codigo_municipio: "004",
          nome_municipio: "AQUIRAZ",
          valor_pago: 50,
          valor_mpe: 20,
          share_mpe: 40,
          percentual_valor: 10,
        },
      ],
    });
    expect(municipios.data[0]).toMatchObject({
      codigo_municipio: "004",
      valor_total: 50,
      percentual_financeiro: 10,
    });
  });

  it("origem por cidade: separa o próprio município do resto do Ceará", () => {
    const rows = originSchema.parse({
      data: [
        { ibge_empresa: "2301000", municipio_empresa: "AQUIRAZ", uf_empresa: "CE", valor_pago: 60, qtd_fornecedores: 2, percentual_valor: 60 },
        { ibge_empresa: "2304400", municipio_empresa: "FORTALEZA", uf_empresa: "CE", valor_pago: 30, qtd_fornecedores: 5, percentual_valor: 30 },
        { ibge_empresa: "3550308", municipio_empresa: "SÃO PAULO", uf_empresa: "SP", valor_pago: 10, qtd_fornecedores: 1, percentual_valor: 10 },
      ],
    });
    const grupos = groupOrigin(rows, "Aquiraz");
    expect(grupos.find((g) => g.key === "local")?.share).toBeCloseTo(60);
    expect(grupos.find((g) => g.key === "fora")?.value).toBe(10);
  });

  it("natureza: elemento e categoria", () => {
    const rows = natureSchema.parse({
      data: [
        { elemento: "30", categoria: "Material de consumo", valor_pago: 80, percentual_total: 80, qtd_pagamentos: 9, qtd_empenhos: 3, qtd_fornecedores: 2 },
      ],
    });
    expect(rows[0]).toMatchObject({
      codigo_natureza: "30",
      descricao_natureza: "Material de consumo",
      valor_total: 80,
      quantidade_licitacoes: 3,
    });
  });

  it("gráficos com uma série por porte juntam os pontos", () => {
    const barras = (y: number[]) => ({
      data: {
        data: [
          { type: "bar", name: "ME", x: ["ME"], y: [y[0]] },
          { type: "bar", name: "EPP", x: ["EPP"], y: [y[1]] },
        ],
        layout: {},
      },
    });
    expect(valueChartSchema.parse(barras([10, 20]))).toEqual([
      { label: "ME", value: 10 },
      { label: "EPP", value: 20 },
    ]);
    expect(companyChartSchema.parse(barras([3, 4]))).toEqual([
      { label: "ME", value: 3 },
      { label: "EPP", value: 4 },
    ]);
    expect(averageSchema.parse(barras([5, 6]))).toEqual([
      { label: "ME", value: 5 },
      { label: "EPP", value: 6 },
    ]);
  });
});

describe("Indicadores (KPIs) e análises de execução", () => {
  it("formata cada unidade e nunca mostra zero no lugar de sem dado", async () => {
    const { formatKpi } = await import("@/features/analytics/execucao-contracts");
    expect(formatKpi({ valor: 36.05, unidade: "%" })).toBe("36,1%");
    expect(formatKpi({ valor: -2.5, unidade: "p.p." })).toBe("-2,5 p.p.");
    expect(formatKpi({ valor: 1, unidade: "dias" })).toBe("1 dia");
    expect(formatKpi({ valor: null, unidade: "%" })).toBe("—");
  });

  it("lê a resposta de /kpis e encontra pela chave", async () => {
    const { kpisSchema, kpiPorChave } = await import(
      "@/features/analytics/execucao-contracts"
    );
    const r = kpisSchema.parse({
      data: {
        cobertura_cadastral: 92.4,
        alerta_cobertura: true,
        ressalva: "O porte é o cadastro atual.",
        kpis: [
          {
            id: "KPI-01",
            chave: "share_financeiro_mpe",
            nome: "Share financeiro das MPEs",
            valor: 36.05,
            unidade: "%",
            numerador: 10,
            denominador: 27.7,
            formula: "valor MPE / valor total",
            cobertura: 92.4,
            detalhes: null,
          },
        ],
      },
    });
    expect(r.alerta_cobertura).toBe(true);
    expect(kpiPorChave(r, "share_financeiro_mpe")?.valor).toBe(36.05);
    expect(kpiPorChave(r, "nao_existe")).toBeNull();
  });
});
