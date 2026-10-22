import type { Role } from "@/shared/types/auth";

export const ROLE_HOME: Record<Role, string> = {
  gestor: "/gestor/dashboard",
  empresa: "/empresa/dashboard",
  admin: "/admin/dashboard",
};

export const COOKIE_NAME = "atlas_token";
