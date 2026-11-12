import { describe, expect, it } from "vitest";
import { mockLogin, mockMe } from "@/features/auth/api/auth.mock";
import { mockAssinaturas } from "@/features/assinatura/mock-store";
import { valorDoCiclo } from "@/features/assinatura/periodo";
import { CADASTRO_GESTOR, ROLE_HOME } from "@/shared/config/routes";

describe("Upgrade da conta grátis para Gestor (modo de exemplo)", () => {
  it("o cadastro do Gestor começa pela conta grátis", () => {
    expect(CADASTRO_GESTOR).toBe("/cadastro/gratis?plano=gestor");
  });

  it("só vira Gestor depois do pagamento confirmado", async () => {
    const { token, user } = await mockLogin("gratis@atlas.com", "123456");
    expect(user.role).toBe("cadastrado");

    const id = mockAssinaturas.iniciar(user.id, 49.9);
    expect(mockAssinaturas.minha(user.id)).toMatchObject({
      id,
      status: "PENDENTE",
    });
    expect((await mockMe(token)).role).toBe("cadastrado");

    mockAssinaturas.ativar(id, user.id);
    const depois = await mockMe(token);
    expect(depois.role).toBe("gestor");
    expect(ROLE_HOME[depois.role]).toBe("/gestor/dashboard");
    // O município do cadastro continua com a conta.
    // (o mock da conta grátis usa "amontada", em minúsculas de propósito)
    expect(depois.municipioNome).toBe("amontada");
  });

  it("ninguém ativa a assinatura de outra pessoa", () => {
    const id = mockAssinaturas.iniciar("4", 49.9);
    expect(() => mockAssinaturas.ativar(id, "2")).toThrow("não encontrada");
  });
});

describe("Cancelamento pelo site (modo de exemplo)", () => {
  it("continua Gestor até o fim do período pago e depois volta a ser grátis", () => {
    const usuario = "teste-cancelamento";
    const ativada = new Date("2026-10-10T12:00:00Z");
    const id = mockAssinaturas.iniciar(usuario, 49.9);
    mockAssinaturas.ativar(id, usuario, ativada);

    const cancelada = mockAssinaturas.cancelar(
      usuario,
      new Date("2026-10-29T12:00:00Z"),
    );
    expect(cancelada.status).toBe("CANCELADA");
    expect(cancelada.acessoAte).toEqual(new Date("2026-11-10T12:00:00Z"));

    expect(
      mockAssinaturas.virouGestor(usuario, new Date("2026-11-09T12:00:00Z")),
    ).toBe(true);
    expect(
      mockAssinaturas.virouGestor(usuario, new Date("2026-11-10T12:00:01Z")),
    ).toBe(false);
  });

  it("sem assinatura ativa, não cancela", () => {
    expect(() => mockAssinaturas.cancelar("ninguem")).toThrow(
      "não tem uma assinatura ativa",
    );
  });
});

describe("Plano anual (modo de exemplo)", () => {
  it("custa 10 mensalidades (2 meses grátis)", () => {
    expect(valorDoCiclo(49.9, "ANUAL")).toBe(499);
    expect(valorDoCiclo(49.9, "MENSAL")).toBe(49.9);
  });

  it("cancelado, o acesso vai até completar o ano pago", () => {
    const usuario = "teste-anual";
    const id = mockAssinaturas.iniciar(usuario, 49.9, "ANUAL");
    mockAssinaturas.ativar(id, usuario, new Date("2026-10-10T12:00:00Z"));
    const cancelada = mockAssinaturas.cancelar(
      usuario,
      new Date("2026-12-01T12:00:00Z"),
    );
    expect(cancelada.acessoAte).toEqual(new Date("2027-10-10T12:00:00Z"));
  });
});
