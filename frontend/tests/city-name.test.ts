import { describe, expect, it } from "vitest";
import { cityName } from "@/features/analytics/city-name";
import { municipalitiesSchema } from "@/features/analytics/contracts";
import { CE_CITIES } from "@/features/analytics/geo/ce-municipios";
import { CE_NOMES } from "@/features/analytics/geo/ce-nomes";

describe("Nome de município", () => {
  it("a tabela pequena de nomes é igual à do mapa", () => {
    expect(CE_NOMES).toEqual(
      Object.fromEntries(CE_CITIES.map((c) => [c.code, c.label])),
    );
  });

  it("o código do TCE devolve o nome com acento, mesmo vindo sem acento ou em maiúsculas", () => {
    const sg = CE_CITIES.find((c) => c.name === "SAO GONCALO DO AMARANTE")!;
    expect(cityName(sg.code, "Sao Goncalo do Amarante")).toBe("São Gonçalo do Amarante");
    expect(cityName(sg.code, "SAO GONCALO DO AMARANTE")).toBe("São Gonçalo do Amarante");
  });

  it("código desconhecido: só reescreve o que está todo em maiúsculas", () => {
    expect(cityName("999", "SÃO JOSÉ DE MIPIBU")).toBe("São José de Mipibu");
    expect(cityName("999", "Nome Já Bom")).toBe("Nome Já Bom");
    expect(cityName(null, "AQUIRAZ")).toBe("Aquiraz");
  });

  it("a lista de municípios da API já sai com o nome certo", () => {
    const tauá = CE_CITIES.find((c) => c.name === "TAUA")!;
    const r = municipalitiesSchema.parse({
      data: { elements: [{ codigo_municipio: tauá.code, nome_municipio: "Taua" }] },
    });
    expect(r.data.elements[0].nome_municipio).toBe("Tauá");
  });
});
