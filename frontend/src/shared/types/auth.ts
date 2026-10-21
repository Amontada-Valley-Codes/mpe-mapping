export type Role = "gestor" | "empresa" | "admin";

export interface SessionUser {
  id: string;
  nome: string;
  email: string;
  role: Role;
}
