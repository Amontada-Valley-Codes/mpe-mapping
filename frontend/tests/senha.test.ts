import { describe, expect, it } from "vitest";
import { REQUISITOS_SENHA, senhaForte } from "@/shared/lib/senha";

const faltando = (s: string) =>
  REQUISITOS_SENHA.filter((r) => !r.ok(s)).map((r) => r.rotulo);

describe("senha forte", () => {
  it("aceita com maiúscula, minúscula, número e símbolo", () => {
    expect(senhaForte.safeParse("Atlas-2026").success).toBe(true);
    // Letras acentuadas contam como maiúscula/minúscula.
    expect(senhaForte.safeParse("ÇãoAtlas#9").success).toBe(true);
  });

  it("aponta exatamente o que falta", () => {
    expect(faltando("atlas")).toEqual([
      "8 ou mais caracteres",
      "Uma letra maiúscula",
      "Um número",
      "Um símbolo (ex.: ! @ # $)",
    ]);
    expect(faltando("ATLAS2026!")).toEqual(["Uma letra minúscula"]);
    expect(senhaForte.safeParse("atlasqwe1234").success).toBe(false);
  });

  it("recusa mais de 128 caracteres", () => {
    expect(senhaForte.safeParse(`Aa1!${"x".repeat(125)}`).success).toBe(false);
  });
});
