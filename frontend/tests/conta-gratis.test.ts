import { describe, expect, it } from "vitest";
import { parseSession } from "@/features/auth/api/contracts";
import { ROLE_HOME } from "@/shared/config/routes";

const me = (data: Record<string, unknown>) => ({
  data: { id: "u1", status: "ATIVO", ...data },
});

describe("Conta grátis (perfil CADASTRADO)", () => {
  it("aceita o perfil novo e leva para o painel do município", () => {
    const user = parseSession(me({ perfil: "CADASTRADO", nome: "Joana" }));
    expect(user.role).toBe("cadastrado");
    expect(ROLE_HOME[user.role]).toBe("/poder-publico");
  });

  it("lê o município pelo nome usado no cadastro leve (codigoMunicipio)", () => {
    const user = parseSession(
      me({ perfil: "CADASTRADO", codigoMunicipio: "013" }),
    );
    expect(user.municipioCodigo).toBe("013");
  });

  it("continua aceitando municipioCodigo e o nome do município", () => {
    const user = parseSession(
      me({
        perfil: "CADASTRADO",
        municipioCodigo: "2301000",
        municipioNome: "Aquiraz",
      }),
    );
    expect(user).toMatchObject({
      municipioCodigo: "2301000",
      municipioNome: "Aquiraz",
    });
  });

  it("sem município, a sessão vale mas não inventa um", () => {
    const user = parseSession(me({ perfil: "CADASTRADO" }));
    expect(user.municipioCodigo).toBeUndefined();
    expect(user.municipioNome).toBeUndefined();
  });

  it("recusa código de município com caracteres estranhos", () => {
    expect(() =>
      parseSession(me({ perfil: "CADASTRADO", codigoMunicipio: "<x>" })),
    ).toThrow();
  });
});
