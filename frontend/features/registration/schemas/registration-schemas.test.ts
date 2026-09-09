import { describe, expect, it } from "vitest";

import {
  cnpjStepSchema,
  isValidCnpj,
  normalizeCnpj,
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
});
