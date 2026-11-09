import { describe, expect, it } from "vitest";
import { buildOpportunityFixtures } from "@/features/oportunidades/fixtures";
import {
  highlight,
  matchOpportunity,
  matchReason,
} from "@/features/oportunidades/search";

const ops = buildOpportunityFixtures(new Date(2026, 9, 28));
const byId = (id: string) => ops.find((o) => o.id === id)!;

describe("Busca por palavra-chave (F3.1)", () => {
  it("acha pelos itens do edital, sem ligar para acento", () => {
    const m = matchOpportunity(byId("007"), "feijao");
    expect(m?.fields).toEqual(["itens"]);
    expect(m?.items).toEqual(["Feijão carioca, pacote de 1 kg"]);
  });

  it("exige todas as palavras", () => {
    expect(matchOpportunity(byId("001"), "notebook monitor")).not.toBeNull();
    expect(matchOpportunity(byId("001"), "notebook arroz")).toBeNull();
  });

  it("explica onde encontrou", () => {
    const m = matchOpportunity(byId("001"), "notebook")!;
    expect(matchReason(m, "notebook")).toBe(
      'Encontramos "notebook" em itens do edital: Notebook i5, 8 GB de memória, SSD 256 GB.',
    );
  });

  it("marca o trecho original, mesmo com acento", () => {
    expect(highlight("Aquisição de alimentos", "aquisicao")).toEqual([
      { text: "Aquisição", hit: true },
      { text: " de alimentos", hit: false },
    ]);
  });

  it("sem palavra, não marca nada", () => {
    expect(highlight("Texto", "  ")).toEqual([{ text: "Texto", hit: false }]);
  });
});
