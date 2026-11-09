import { describe, expect, it } from "vitest";
import { defaultYear } from "@/features/analytics/default-year";

const anos = (...rows: [number, number | null][]) =>
  rows.map(([ano, valor_total]) => ({ ano, valor_total }));

describe("Ano em que o painel abre", () => {
  it("fica no ano padrão quando a cidade tem compras nele", () => {
    expect(defaultYear(2025, anos([2025, 10], [2026, 50]))).toBe(2025);
  });

  it("vai para o ano mais recente com compras quando o padrão está vazio (Amontada: só 2026)", () => {
    expect(defaultYear(2025, anos([2024, 0], [2025, null], [2026, 13_350_595]))).toBe(2026);
    expect(defaultYear(2025, anos([2023, 5], [2024, 7]))).toBe(2024);
  });

  it("sem lista de anos, ou sem nenhum ano com compras, não muda", () => {
    expect(defaultYear(2025, undefined)).toBe(2025);
    expect(defaultYear(2025, anos([2025, 0], [2026, null]))).toBe(2025);
    expect(defaultYear(2025, [])).toBe(2025);
  });
});
