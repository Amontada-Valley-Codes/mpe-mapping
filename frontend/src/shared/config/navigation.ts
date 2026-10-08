import type { Role } from "@/shared/types/auth";
export interface NavItem {
  label: string;
  href: string;
  icon:
    | "home"
    | "search"
    | "bookmark"
    | "chart"
    | "map"
    | "building"
    | "review"
    | "users"
    | "credit";
}
export const ROLE_LABEL: Record<Role, string> = {
  empresa: "Empresa",
  gestor: "Gestor Público",
  admin: "Administrador",
};
export const NAV: Record<Role, NavItem[]> = {
  empresa: [
    { label: "Visão geral", href: "/empresa/dashboard", icon: "home" },
    { label: "Oportunidades", href: "/empresa/oportunidades", icon: "search" },
    { label: "Acompanhadas", href: "/empresa/acompanhadas", icon: "bookmark" },
  ],
  gestor: [
    { label: "Visão geral", href: "/gestor/dashboard", icon: "home" },
    { label: "Evolução", href: "/gestor/evolucao", icon: "chart" },
    { label: "Origem", href: "/gestor/origem", icon: "map" },
    { label: "Natureza das despesas", href: "/gestor/natureza", icon: "chart" },
    { label: "Diagnóstico", href: "/gestor/diagnostico", icon: "review" },
    {
      label: "Distribuição territorial",
      href: "/gestor/territorio",
      icon: "map",
    },
  ],
  admin: [
    { label: "Visão geral", href: "/admin/dashboard", icon: "home" },
    { label: "Revisões", href: "/admin/revisoes", icon: "review" },
    { label: "Empresas", href: "/admin/empresas", icon: "building" },
    { label: "Usuários", href: "/admin/usuarios", icon: "users" },
    { label: "Assinaturas", href: "/admin/assinaturas", icon: "credit" },
  ],
};
