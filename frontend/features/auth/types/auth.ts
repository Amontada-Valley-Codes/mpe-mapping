/**
 * Perfis de acesso do Atlas.
 *
 * Não existe perfil "GESTOR" separado: a leitura analítica (indicadores de
 * MPE, origem dos fornecedores etc.) é pública e não exige login — o
 * gestor municipal usa exatamente a mesma experiência do visitante, na
 * Landing Page ou em /analises.
 */
export type AuthRole = "ADMIN" | "EMPRESA";

export type AuthStatus =
  | "PENDENTE"
  | "ATIVO"
  | "INATIVO"
  | "BLOQUEADO";

export type AuthUser = {
  id: string;
  nome: string;
  email: string;
  perfil: AuthRole;
  status: AuthStatus;
  empresaId?: string;
  permissoes: string[];
};

export type LoginInput = {
  email: string;
  password: string;
};

export type LoginResponse = {
  user: AuthUser;
};