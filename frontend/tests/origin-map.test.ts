import { describe, expect, it } from "vitest";
import { CE_CITIES } from "@/features/analytics/geo/ce-municipios";
import {
  MAP_COLORS,
  MAP_EMPTY,
  mapScale,
  originMapData,
} from "@/features/analytics/origin-map";
import type { OriginRecord } from "@/features/analytics/gestor-contracts";

const row = (
  municipio: string | null,
  uf: string | null,
  valor_total: number,
  quantidade_empresas: number | null = null,
): OriginRecord => ({
  municipio,
  uf,
  valor_total,
  quantidade_empresas,
  percentual_financeiro: 0,
});

describe("geometria do Ceará", () => {
  it("traz os 184 municípios, cada um com contorno e nome para exibir", () => {
    expect(CE_CITIES).toHaveLength(184);
    expect(new Set(CE_CITIES.map((c) => c.ibge)).size).toBe(184);
    for (const city of CE_CITIES) {
      expect(city.d.startsWith("M")).toBe(true);
      expect(city.label.length).toBeGreaterThan(2);
    }
    expect(CE_CITIES.find((c) => c.name === "ITAPAJE")?.label).toBe("Itapajé");
  });
});

describe("originMapData", () => {
  it("casa o nome da cidade sem caixa nem acento e soma duplicados", () => {
    const data = originMapData(
      [
        row("SÃO BENEDITO", "CE", 300, 3),
        row("Sao Benedito", "CE", 100, 1),
        row("FORTALEZA", "CE", 600, 10),
      ],
      CE_CITIES,
    );
    const benedito = CE_CITIES.find((c) => c.label === "São Benedito")!;
    expect(data.byIbge.get(benedito.ibge)).toEqual({
      value: 400,
      companies: 4,
      share: 40,
    });
    expect(data.mapped).toBe(1000);
    expect(data.outside).toBe(0);
  });

  it("separa o que não cabe no mapa: outro estado, sem cidade e nome desconhecido", () => {
    const data = originMapData(
      [
        row("FORTALEZA", "CE", 500),
        row("NATAL", "RN", 200),
        row(null, null, 100),
        row("CIDADE INVENTADA", "CE", 200),
      ],
      CE_CITIES,
    );
    expect(data.total).toBe(1000);
    expect(data.mapped).toBe(500);
    expect(data.outside).toBe(300);
    expect(data.unmatched).toBe(200);
  });

  it("não confunde cidade de outro estado com homônima do Ceará", () => {
    const data = originMapData([row("FORTALEZA", "SP", 50)], CE_CITIES);
    expect(data.byIbge.size).toBe(0);
    expect(data.outside).toBe(50);
  });

  it("todo município do cadastro é encontrado pelo próprio nome", () => {
    const rows = CE_CITIES.map((c) => row(c.name, "CE", 1));
    expect(originMapData(rows, CE_CITIES).byIbge.size).toBe(184);
  });
});

describe("mapScale", () => {
  it("divide as cidades com pagamento em até cinco faixas, da mais clara à mais escura", () => {
    const values = Array.from({ length: 50 }, (_, i) => (i + 1) * 10);
    const scale = mapScale(values);
    expect(scale.legend).toHaveLength(5);
    expect(scale.colorOf(10)).toBe(MAP_COLORS[0]);
    expect(scale.colorOf(500)).toBe(MAP_COLORS[4]);
    // faixas sem sobreposição e em ordem crescente
    for (let i = 1; i < scale.legend.length; i += 1)
      expect(scale.legend[i].min).toBeGreaterThan(scale.legend[i - 1].max);
  });

  it("não quebra a cor quando um valor concentra tudo", () => {
    const scale = mapScale([1, 1, 1, 1_000_000]);
    expect(scale.colorOf(1)).toBe(MAP_COLORS[0]);
    expect(scale.colorOf(1_000_000)).toBe(MAP_COLORS[4]);
  });

  it("com um valor só ou nenhum, usa uma faixa e cinza para o resto", () => {
    expect(mapScale([]).legend).toHaveLength(0);
    expect(mapScale([]).colorOf(undefined)).toBe(MAP_EMPTY);
    const one = mapScale([42]);
    expect(one.legend).toHaveLength(1);
    expect(one.colorOf(42)).toBe(MAP_COLORS[3]);
    expect(one.colorOf(0)).toBe(MAP_EMPTY);
  });
});
