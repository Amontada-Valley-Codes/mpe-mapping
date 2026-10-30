import { describe, expect, it, vi } from "vitest";
// O CSRF só é buscado quando há backend; no modo de exemplo não é chamado.
vi.mock("@/features/auth/server/csrf", () => ({ csrfHeaders: async () => ({}) }));
import {
  confirmEmail,
  signUpFree,
  unsubscribe,
  type SignupInput,
} from "@/features/cadastro-gratis/api";

const valido: SignupInput = {
  nome: "Maria da Silva",
  email: "maria@email.com",
  senha: "senha-forte-123",
  codigoMunicipio: "2301000",
  aceitaAlertas: true,
};

describe("Cadastro grátis (F2.2)", () => {
  it("aceita um cadastro completo", async () => {
    await expect(signUpFree(valido)).resolves.toEqual({ ok: true });
  });

  it("aponta o campo com problema", async () => {
    await expect(signUpFree({ ...valido, email: "maria" })).resolves.toEqual({
      ok: false,
      message: "Informe um e-mail válido.",
      field: "email",
    });
    await expect(signUpFree({ ...valido, senha: "123" })).resolves.toMatchObject({
      ok: false,
      field: "senha",
    });
    await expect(
      signUpFree({ ...valido, codigoMunicipio: "" }),
    ).resolves.toMatchObject({ ok: false, field: "codigoMunicipio" });
  });

  it("links sem token válido já respondem sem chamar o servidor", async () => {
    await expect(confirmEmail("")).resolves.toMatchObject({ ok: false });
    await expect(unsubscribe("curto")).resolves.toMatchObject({ ok: false });
  });
});
