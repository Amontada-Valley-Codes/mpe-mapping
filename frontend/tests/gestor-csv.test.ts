import { describe, expect, it } from "vitest";
import {
  natureBlock,
  sizeBlock,
  toCsv,
  yearsBlock,
} from "@/features/analytics/gestor-csv";

const values = [
  { label: "DEMAIS", value: 278913739.31 },
  { label: "EPP", value: 19667711.94 },
  { label: "ME", value: 8286855.66 },
  { label: "NÃO INFORMADO", value: 684600 },
];
const companies = [
  { label: "DEMAIS", value: 36 },
  { label: "EPP", value: 30 },
  { label: "ME", value: 52 },
  { label: "NÃO INFORMADO", value: 1 },
];

describe("Planilha do Gestor", () => {
  it("traz ME e EPP separados e nunca uma soma MPE", () => {
    const csv = toCsv("Visão geral", [["Município", "Aquiraz"]], [
      sizeBlock(values, companies),
      yearsBlock([{ year: 2025, values }]),
    ]);
    expect(csv).toContain('"Microempresas (ME)"');
    expect(csv).toContain('"Empresas de pequeno porte (EPP)"');
    expect(csv).not.toMatch(/\bMPE\b|micro e pequenas/i);
  });

  it("usa ponto e vírgula entre colunas e vírgula nos decimais", () => {
    const csv = toCsv("Visão geral", [], [sizeBlock(values, companies)]);
    expect(csv).toContain('"Microempresas (ME)";"8286855,66";"2,7";"52"');
  });

  it("não mostra contagem de empresas para porte não informado", () => {
    const csv = toCsv("Visão geral", [], [sizeBlock(values, companies)]);
    expect(csv).toContain('"Porte não informado";"684600";"0,2";"Sem dado"');
  });

  it("protege textos que a planilha leria como fórmula", () => {
    const csv = toCsv("Natureza", [], [
      natureBlock([
        {
          codigo_natureza: "39",
          descricao_natureza: "=HYPERLINK(1)",
          valor_total: 10,
          quantidade_licitacoes: 1,
          percentual_total: 100,
        },
      ]),
    ]);
    expect(csv).toContain(`"'=HYPERLINK(1)"`);
  });
});
