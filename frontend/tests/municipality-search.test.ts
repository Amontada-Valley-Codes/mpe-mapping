// @vitest-environment jsdom
import { createElement as h, useState } from "react";
import { afterEach, describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import type { UseQueryResult } from "@tanstack/react-query";
import { MunicipalitySelect } from "@/features/analytics/components/MunicipalitySelect";
import { PublicFiltersForm } from "@/features/analytics/components/PublicFilters";
import { PremiumFilters } from "@/features/analytics/components/PremiumFilters";
import { PublicIndicators } from "@/features/analytics/components/PublicIndicators";
import { selectAnnualExpense } from "@/features/analytics/expense-contracts";
const municipalities = [
  { codigo_municipio: "001", nome_municipio: "Fortaleza" },
  { codigo_municipio: "002", nome_municipio: "São Gonçalo" },
  { codigo_municipio: "003", nome_municipio: "Amontada" },
  { codigo_municipio: "004", nome_municipio: "Sobral" },
  { codigo_municipio: "005", nome_municipio: "Caucaia" },
];
afterEach(cleanup);
function search(value: string) {
  fireEvent.change(screen.getByRole("searchbox"), { target: { value } });
}
describe("Pesquisa de municípios", () => {
  it("filtra imediatamente, ignora caixa e acentos, sem alterar a lista original", () => {
    render(
      h(MunicipalitySelect, { municipalities, value: "", onChange: vi.fn() }),
    );
    search("FoRt");
    expect(screen.getByRole("option", { name: "Fortaleza" })).toBeTruthy();
    expect(screen.queryByRole("option", { name: "Amontada" })).toBeNull();
    search("sao");
    expect(screen.getByRole("option", { name: "São Gonçalo" })).toBeTruthy();
    expect(municipalities).toHaveLength(5);
  });
  it("preserva o código selecionado ao pesquisar outro nome, não encontrar resultados e limpar", () => {
    function Harness() {
      const [value, setValue] = useState("");
      return h(MunicipalitySelect, {
        municipalities,
        value,
        onChange: setValue,
      });
    }
    render(h(Harness));
    search("fort");
    fireEvent.change(screen.getByRole("combobox"), {
      target: { value: "001" },
    });
    search("inexistente");
    expect(screen.getByText("Nenhum município encontrado.")).toBeTruthy();
    expect((screen.getByRole("combobox") as HTMLSelectElement).value).toBe(
      "001",
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Limpar busca de município" }),
    );
    expect((screen.getByRole("searchbox") as HTMLInputElement).value).toBe("");
    expect(screen.getAllByRole("option")).toHaveLength(6);
    expect((screen.getByRole("combobox") as HTMLSelectElement).value).toBe(
      "001",
    );
    expect(screen.queryByText("Nenhum município encontrado.")).toBeNull();
  });
  it("busca não aplica filtros nem altera ano; aplica somente a seleção confirmada", () => {
    const apply = vi.fn();
    render(
      h(PublicFiltersForm, {
        municipalities,
        loading: false,
        onRetry: vi.fn(),
        onApply: apply,
      }),
    );
    search("FORT");
    expect(apply).not.toHaveBeenCalled();
    fireEvent.change(screen.getByRole("combobox", { name: "Município" }), {
      target: { value: "001" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Limpar busca de município" }),
    );
    expect(apply).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Aplicar filtros" }));
    expect(apply).toHaveBeenCalledWith({
      municipality: "001",
      startYear: 2025,
      endYear: 2025,
    });
  });
  it("mantém comparação de até quatro municípios durante buscas sucessivas", () => {
    const apply = vi.fn();
    render(
      h(PremiumFilters, {
        municipalities,
        loading: false,
        allowComparison: true,
        onRetry: vi.fn(),
        onApply: apply,
      }),
    );
    fireEvent.click(
      screen.getByRole("radio", { name: "Comparação entre municípios" }),
    );
    for (const item of municipalities.slice(0, 4)) {
      search(item.nome_municipio);
      fireEvent.change(
        screen.getByRole("combobox", {
          name: "Adicionar município à comparação",
        }),
        { target: { value: item.codigo_municipio } },
      );
    }
    expect((screen.getByRole("combobox") as HTMLSelectElement).disabled).toBe(
      true,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Limpar busca de município" }),
    );
    expect((screen.getByRole("searchbox") as HTMLInputElement).value).toBe("");
    fireEvent.click(screen.getByRole("button", { name: "Aplicar filtros" }));
    expect(apply.mock.calls[0][1]).toEqual({
      mode: "comparison",
      municipalities: ["001", "002", "003", "004"],
    });
    fireEvent.click(screen.getByRole("button", { name: "Remover Fortaleza" }));
    expect((screen.getByRole("combobox") as HTMLSelectElement).disabled).toBe(
      false,
    );
  });
});
function query<T>(data: T) {
  return {
    data,
    isPending: false,
    isError: false,
    refetch: vi.fn(),
  } as unknown as UseQueryResult<T, Error>;
}
describe("Cards do Poder Público", () => {
  it("seleciona valor anual pronto sem somar anos ou substituir ausência por zero", () => {
    const payload = {
      data: [
        { ano: 2024, valor_total: 111 },
        { ano: 2025, valor_total: 777 },
      ],
    };
    expect(selectAnnualExpense(payload, 2025)).toBe(777);
    expect(selectAnnualExpense(payload, 2023)).toBeNull();
    expect(selectAnnualExpense({ data: [{ ano: 2025 }] }, 2025)).toBeNull();
    expect(
      selectAnnualExpense({ data: [{ ano: 2025, valor_total: 0 }] }, 2025),
    ).toBe(0);
    expect(
      selectAnnualExpense(
        {
          data: [
            { ano: 2025, valor_total: 1 },
            { ano: 2025, valor_total: 2 },
          ],
        },
        2025,
      ),
    ).toBeNull();
  });
  it("distingue destaque ME da despesa de todos os portes e não mostra percentuais inventados", () => {
    render(
      h(PublicIndicators, {
        values: query([
          { label: "ME", value: 100 },
          { label: "EPP", value: 900 },
        ]),
        companies: query([
          { label: "ME", value: 5 },
          { label: "EPP", value: 90 },
        ]),
        expense: query(777),
      }),
    );
    expect(
      screen.getByRole("heading", { name: "Valor empenhado · ME" }),
    ).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Empresas · ME" })).toBeTruthy();
    expect(
      screen.getByRole("heading", {
        name: "Valor empenhado · todos os portes",
      }),
    ).toBeTruthy();
    expect(screen.getByText(/777,00/)).toBeTruthy();
    expect(screen.queryByText(/900,00/)).toBeNull();
    expect(screen.queryByText(/Participação percentual/)).toBeNull();
    expect(screen.queryByText(/Indisponível/)).toBeNull();
    expect(screen.queryByText(/API/)).toBeNull();
  });
  it("omite métricas ausentes sem card técnico", () => {
    render(
      h(PublicIndicators, {
        values: query([{ label: "ME", value: 0 }]),
        companies: query([]),
        expense: query(null),
      }),
    );
    expect(screen.getAllByRole("article")).toHaveLength(1);
    expect(screen.getByText(/0,00/)).toBeTruthy();
    expect(screen.queryByText("Indisponível")).toBeNull();
  });
});
