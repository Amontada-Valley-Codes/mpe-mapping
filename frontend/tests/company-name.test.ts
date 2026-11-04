import { describe, expect, it } from "vitest";
import { companyName } from "@/features/analytics/company-name";

describe("companyName", () => {
  it("capitaliza o nome e mantém as siglas de tipo de empresa", () => {
    expect(companyName("FARMACIA BOA VIDA EPP")).toBe("Farmacia Boa Vida EPP");
    expect(companyName("CONSTRUTORA ALFA SA")).toBe("Construtora Alfa S/A");
    expect(companyName("MERCADINHO DO ZE LTDA ME")).toBe(
      "Mercadinho do Ze LTDA ME",
    );
    expect(companyName("JOAO DA SILVA 01234567890 MEI")).toBe(
      "Joao da Silva 01234567890 MEI",
    );
  });

  it("nome vazio ou ausente não quebra", () => {
    expect(companyName(null)).toBe("Fornecedor não informado");
    expect(companyName("  ")).toBe("Fornecedor não informado");
  });
});
