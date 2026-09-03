import { describe, expect, it } from "vitest";

import { getAuthDestination } from "@/features/auth/lib/auth-destination";
import type {
  AuthRole,
  AuthStatus,
  AuthUser,
} from "@/features/auth/types/auth";

function criarUsuario(perfil: AuthRole, status: AuthStatus): AuthUser {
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
    ["GESTOR", "ATIVO", "/dashboard"],
    ["MPE", "ATIVO", "/empresa/dashboard"],
    ["MPE", "PENDENTE", "/cadastro"],
    ["ADMIN", "PENDENTE", "/acesso-negado"],
    ["GESTOR", "INATIVO", "/acesso-negado"],
    ["MPE", "BLOQUEADO", "/acesso-negado"],
  ] satisfies Array<[AuthRole, AuthStatus, string]>)(
    "direciona %s com status %s para %s",
    (perfil, status, destinoEsperado) => {
      const usuario = criarUsuario(perfil, status);

      expect(getAuthDestination(usuario)).toBe(destinoEsperado);
    },
  );

  it("retorna somente caminhos internos predefinidos", () => {
    const destinos = [
      getAuthDestination(criarUsuario("ADMIN", "ATIVO")),
      getAuthDestination(criarUsuario("GESTOR", "ATIVO")),
      getAuthDestination(criarUsuario("MPE", "ATIVO")),
      getAuthDestination(criarUsuario("MPE", "PENDENTE")),
    ];

    for (const destino of destinos) {
      expect(destino).toMatch(/^\/(?!\/)/);
      expect(destino).not.toContain("://");
    }
  });
});
