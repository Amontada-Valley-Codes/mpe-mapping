export type AuthRole = "ADMIN" | "GESTOR" | "EMPRESA";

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