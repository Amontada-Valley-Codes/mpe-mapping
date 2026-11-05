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
    | "mapa"
    | "building"
    | "review"
    | "users"
    | "credit"
    | "layers"
    | "compare"
    | "help"
    | "tag";
}
export const ROLE_LABEL: Record<Role, string> = {
  empresa: "Empresa",
  gestor: "Gestor Público",
  admin: "Administrador",
  cadastrado: "Conta grátis",
};
export const NAV: Record<Role, NavItem[]> = {
  empresa: [
    { label: "Início", href: "/empresa/dashboard", icon: "home" },
    { label: "Oportunidades", href: "/empresa/oportunidades", icon: "search" },
    { label: "Acompanhadas", href: "/empresa/acompanhadas", icon: "bookmark" },
  ],
  gestor: [
    { label: "Visão geral", href: "/gestor/dashboard", icon: "home" },
    { label: "Evolução", href: "/gestor/evolucao", icon: "chart" },
    { label: "Origem dos fornecedores", href: "/gestor/origem", icon: "map" },
    {
      label: "Natureza das despesas",
      href: "/gestor/natureza",
      icon: "layers",
    },
    { label: "Órgãos e fornecedores", href: "/gestor/orgaos", icon: "building" },
    { label: "Comparar municípios", href: "/gestor/comparar", icon: "compare" },
    { label: "Mapa do Ceará", href: "/gestor/mapa", icon: "mapa" },
  ],
  admin: [
    { label: "Visão geral", href: "/admin/dashboard", icon: "home" },
    { label: "Revisões", href: "/admin/revisoes", icon: "review" },
    { label: "Empresas", href: "/admin/empresas", icon: "building" },
    { label: "Usuários", href: "/admin/usuarios", icon: "users" },
    { label: "Assinaturas", href: "/admin/assinaturas", icon: "credit" },
    { label: "Planos e preços", href: "/admin/planos", icon: "tag" },
    { label: "Chamados", href: "/admin/chamados", icon: "help" },
  ],
  cadastrado: [],
};

/** Links do rodapé do menu lateral: telas de apoio que não são uma aba. */
export const NAV_FOOTER: Partial<Record<Role, NavItem[]>> = {
  gestor: [
    {
      label: "Qualidade dos dados",
      href: "/gestor/diagnostico",
      icon: "review",
    },
    { label: "Falar com o suporte", href: "/gestor/ajuda", icon: "help" },
  ],
  empresa: [
    { label: "Falar com o suporte", href: "/empresa/ajuda", icon: "help" },
  ],
};

/** Itens do menu do perfil, no canto superior direito. */
export const ACCOUNT_MENU: Record<Role, { label: string; href: string }[]> = {
  empresa: [
    { label: "Perfil e preferências", href: "/empresa/perfil" },
    { label: "Assinatura", href: "/empresa/assinatura" },
  ],
  gestor: [
    { label: "Perfil e preferências", href: "/gestor/configuracoes" },
    { label: "Assinatura", href: "/gestor/assinatura" },
  ],
  admin: [],
  cadastrado: [],
};

/** Nome de cada tela, usado no caminho "Perfil › Tela" da barra superior. */
export function pageTitle(role: Role, pathname: string): string {
  const all = [
    ...NAV[role],
    ...(NAV_FOOTER[role] ?? []),
    ...ACCOUNT_MENU[role].map((i) => ({ ...i, icon: "home" as const })),
  ];
  const match = all
    .filter((item) => pathname.startsWith(item.href))
    .sort((a, b) => b.href.length - a.href.length)[0];
  if (pathname.startsWith("/empresa/oportunidades/"))
    return "Detalhe da oportunidade";
  if (pathname.startsWith("/empresa/documentos")) return "Documentos";
  if (pathname.endsWith("/configuracoes")) return "Perfil e preferências";
  return match?.label ?? "";
}
