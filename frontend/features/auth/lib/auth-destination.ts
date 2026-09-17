import type { AuthUser } from "@/features/auth/types/auth";

export function getAuthDestination(user: AuthUser): string {
  if (
    user.perfil === "EMPRESA" &&
    user.status === "PENDENTE"
  ) {
    return "/cadastro";
  }

  if (user.status !== "ATIVO") {
    return "/acesso-negado";
  }

  if (user.perfil === "ADMIN") {
    return "/admin/analises";
  }

  if (user.perfil === "GESTOR") {
    return "/analises";
  }

  return "/empresa/dashboard";
}