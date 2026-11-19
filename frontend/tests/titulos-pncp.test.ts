import { describe, expect, it } from "vitest";
import { semCaixaAlta } from "@/features/oportunidades/pncp";

describe("Títulos do PNCP em maiúsculas", () => {
  it("vira texto normal, com a primeira letra maiúscula", () => {
    expect(semCaixaAlta("GERENCIAMENTO DE CRECHES PARA ATENDIMENTO DE CRIANÇAS DE 1 A 3 ANOS")).toBe(
      "Gerenciamento de creches para atendimento de crianças de 1 a 3 anos",
    );
  });

  it("mantém as siglas conhecidas", () => {
    expect(semCaixaAlta("REFORMA DO CRAS E DA UBS DO MUNICÍPIO - CE")).toBe(
      "Reforma do CRAS e da UBS do município - CE",
    );
  });

  it("não mexe em título que já está escrito normalmente, nem em texto curto", () => {
    const normal =
      "Contratação de empresa para execução dos serviços remanescentes do Centro de Referência (CRAS)";
    expect(semCaixaAlta(normal)).toBe(normal);
    expect(semCaixaAlta("LOTE 2")).toBe("LOTE 2");
  });
});
