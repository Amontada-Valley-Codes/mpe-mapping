import { describe, expect, it } from "vitest";

import { getAuthDestination } from "@/features/auth/lib/auth-destination";
import type {
  AuthRole,
  AuthStatus,
  AuthUser,
} from "@/features/auth/types/auth";

function criarUsuario(
  perfil: AuthRole,
  status: AuthStatus,
): AuthUser {
  return {
    id: "usuario-teste",
    nome: "Usuário Teste",
    email: "usuario@atlas.local",
    perfil,
    status,
    permissoes: [],
  };
}

describe("getAuthDestination", () => {
  it.each([
    ["ADMIN", "ATIVO", "/admin/analises"],
    ["EMPRESA", "ATIVO", "/empresa/dashboard"],
    ["EMPRESA", "PENDENTE", "/cadastro"],
    ["ADMIN", "PENDENTE", "/acesso-negado"],
    ["EMPRESA", "INATIVO", "/acesso-negado"],
    ["EMPRESA", "BLOQUEADO", "/acesso-negado"],
  ] satisfies Array<[AuthRole, AuthStatus, string]>)(
    "direciona %s com status %s para %s",
    (perfil, status, destinoEsperado) => {
      const usuario = criarUsuario(perfil, status);

      expect(getAuthDestination(usuario)).toBe(
        destinoEsperado,
      );
    },
  );

  it("retorna somente caminhos internos predefinidos", () => {
    const destinos = [
      getAuthDestination(
        criarUsuario("ADMIN", "ATIVO"),
      ),
      getAuthDestination(
        criarUsuario("EMPRESA", "ATIVO"),
      ),
      getAuthDestination(
        criarUsuario("EMPRESA", "PENDENTE"),
      ),
    ];

    for (const destino of destinos) {
      expect(destino).toMatch(/^\/(?!\/)/);
      expect(destino).not.toContain("://");
    }
  });
});