import { describe, expect, it } from "vitest";

import {
  cnaesStepSchema,
  cnpjStepSchema,
  isValidCnpj,
  municipiosStepSchema,
  normalizeCnpj,
  preferenciasStepSchema,
  responsibleStepSchema,
} from "@/features/registration/schemas/registration-schemas";

describe("registration-schemas", () => {
  describe("CNPJ", () => {
    it("remove a máscara do CNPJ", () => {
      expect(normalizeCnpj("11.222.333/0001-81")).toBe("11222333000181");
    });

    it("aceita um CNPJ com dígitos verificadores válidos", () => {
      expect(isValidCnpj("11.222.333/0001-81")).toBe(true);
    });

    it("normaliza o CNPJ antes de retornar os dados", () => {
      expect(
        cnpjStepSchema.parse({
          cnpj: "11.222.333/0001-81",
        }),
      ).toEqual({
        cnpj: "11222333000181",
      });
    });

    it("rejeita um CNPJ com dígitos inválidos", () => {
      expect(
        cnpjStepSchema.safeParse({
          cnpj: "11.222.333/0001-82",
        }).success,
      ).toBe(false);
    });

    it("rejeita um CNPJ formado por números repetidos", () => {
      expect(
        cnpjStepSchema.safeParse({
          cnpj: "11.111.111/1111-11",
        }).success,
      ).toBe(false);
    });
  });

  describe("responsável", () => {
    const validResponsible = {
      responsavelNome: "Maria da Silva",
      email: "MARIA@EXEMPLO.COM ",
      senha: "Atlas123!",
      confirmarSenha: "Atlas123!",
    };

    it("aceita e normaliza os dados válidos", () => {
      const result = responsibleStepSchema.parse(validResponsible);

      expect(result.responsavelNome).toBe("Maria da Silva");
      expect(result.email).toBe("maria@exemplo.com");
    });

    it("rejeita um e-mail inválido", () => {
      const result = responsibleStepSchema.safeParse({
        ...validResponsible,
        email: "email-invalido",
      });

      expect(result.success).toBe(false);
    });

    it("rejeita uma senha fraca", () => {
      const result = responsibleStepSchema.safeParse({
        ...validResponsible,
        senha: "12345678",
        confirmarSenha: "12345678",
      });

      expect(result.success).toBe(false);
    });

    it("rejeita senhas diferentes", () => {
      const result = responsibleStepSchema.safeParse({
        ...validResponsible,
        confirmarSenha: "OutraSenha123!",
      });

      expect(result.success).toBe(false);

      if (!result.success) {
        expect(result.error.flatten().fieldErrors.confirmarSenha).toContain(
          "As senhas não são iguais.",
        );
      }
    });
  });

  describe("CNAEs", () => {
    it("aceita e normaliza CNAEs válidos", () => {
      const result = cnaesStepSchema.parse({ cnaes: ["4711-3/02"] });

      expect(result.cnaes).toEqual(["4711302"]);
    });

    it("rejeita lista vazia", () => {
      expect(cnaesStepSchema.safeParse({ cnaes: [] }).success).toBe(false);
    });

    it("rejeita CNAE com formato inválido", () => {
      expect(cnaesStepSchema.safeParse({ cnaes: ["123"] }).success).toBe(false);
    });

    it("rejeita CNAEs repetidos", () => {
      const result = cnaesStepSchema.safeParse({
        cnaes: ["4711-3/02", "4711302"],
      });

      expect(result.success).toBe(false);
    });
  });

  describe("municípios", () => {
    const municipioValido = { codigoIbge: "2304400", nome: "Fortaleza" };

    it("aceita ao menos um município", () => {
      const result = municipiosStepSchema.parse({
        municipiosInteresse: [municipioValido],
      });

      expect(result.municipiosInteresse).toEqual([municipioValido]);
    });

    it("rejeita lista vazia", () => {
      expect(
        municipiosStepSchema.safeParse({ municipiosInteresse: [] }).success,
      ).toBe(false);
    });

    it("rejeita municípios repetidos pelo código IBGE", () => {
      const result = municipiosStepSchema.safeParse({
        municipiosInteresse: [municipioValido, municipioValido],
      });

      expect(result.success).toBe(false);
    });
  });

  describe("preferências", () => {
    it("aceita um limite diário válido", () => {
      expect(
        preferenciasStepSchema.parse({ limiteDiarioDigest: 10 }),
      ).toEqual({ limiteDiarioDigest: 10 });
    });

    it("rejeita limite menor que 1", () => {
      expect(
        preferenciasStepSchema.safeParse({ limiteDiarioDigest: 0 }).success,
      ).toBe(false);
    });

    it("rejeita limite maior que 50", () => {
      expect(
        preferenciasStepSchema.safeParse({ limiteDiarioDigest: 51 }).success,
      ).toBe(false);
    });

    it("rejeita valores não inteiros", () => {
      expect(
        preferenciasStepSchema.safeParse({ limiteDiarioDigest: 3.5 }).success,
      ).toBe(false);
    });
  });
});
