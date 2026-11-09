import type { Role } from "@/shared/types/auth";

export const ROLE_HOME: Record<Role, string> = {
  gestor: "/gestor/dashboard",
  empresa: "/empresa/dashboard",
  admin: "/admin/dashboard",
  // A conta grátis não tem painel próprio: é o /poder-publico do município dela.
  cadastrado: "/poder-publico",
};

/**
 * O Gestor Público começa pela conta grátis e assina depois (/assinar).
 * Não existe mais cadastro pago separado.
 */
export const CADASTRO_GESTOR = "/cadastro/gratis?plano=gestor";

export const COOKIE_NAME = "atlas_token";
