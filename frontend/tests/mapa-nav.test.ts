import { describe, expect, it } from "vitest";
import { NAV, pageTitle } from "@/shared/config/navigation";

describe("menu do Gestor com a página do mapa", () => {
  it("tem o item do mapa depois de Comparar municípios, sem mexer nos outros", () => {
    expect(NAV.gestor.map((i) => i.href)).toEqual([
      "/gestor/dashboard",
      "/gestor/evolucao",
      "/gestor/origem",
      "/gestor/natureza",
      "/gestor/orgaos",
      "/gestor/comparar",
      "/gestor/mapa",
    ]);
    expect(NAV.gestor.find((i) => i.href === "/gestor/mapa")).toMatchObject({
      label: "Mapa do Ceará",
      icon: "mapa",
    });
  });

  it("nomeia a página na barra superior", () => {
    expect(pageTitle("gestor", "/gestor/mapa")).toBe("Mapa do Ceará");
    // as telas vizinhas continuam com o próprio nome
    expect(pageTitle("gestor", "/gestor/origem")).toBe(
      "Origem dos fornecedores",
    );
    expect(pageTitle("gestor", "/gestor/comparar")).toBe("Comparar municípios");
  });

  it("os outros perfis não ganham o item", () => {
    for (const role of ["empresa", "admin", "cadastrado"] as const)
      expect(NAV[role].some((i) => i.href.includes("mapa"))).toBe(false);
  });
});
