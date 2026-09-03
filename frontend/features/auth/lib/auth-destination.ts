import type { AuthUser } from "@/features/auth/types/auth";

export function getAuthDestination(user: AuthUser): string {
  if (user.perfil === "MPE" && user.status === "PENDENTE") {
    return "/cadastro";
  }

  if (user.status !== "ATIVO") {
    return "/acesso-negado";
  }

  switch (user.perfil) {
    case "ADMIN":
      return "/admin/analises";

    case "GESTOR":
      return "/dashboard";

    case "MPE":
      return "/empresa/dashboard";

    default:
      return "/acesso-negado";
  }
}
