import { HttpError } from "@/shared/lib/http";
import type { Role, SessionUser } from "@/shared/types/auth";
import type { LoginResponse } from "./contracts";
const USERS: (SessionUser & { senha: string })[] = [
  {
    id: "1",
    nome: "Rafael · Gestor",
    email: "gestor@atlas.com",
    role: "gestor",
    senha: "123456",
  },
  {
    id: "2",
    nome: "Marina · Empresa",
    email: "empresa@atlas.com",
    role: "empresa",
    senha: "123456",
  },
  {
    id: "3",
    nome: "Camila · Admin",
    email: "admin@atlas.com",
    role: "admin",
    senha: "123456",
  },
];
function publicUser(u: SessionUser): SessionUser {
  return { id: u.id, nome: u.nome, email: u.email, role: u.role };
}
export async function mockLogin(
  email: string,
  senha: string,
): Promise<LoginResponse> {
  const u = USERS.find(
    (x) => x.email === email.trim().toLowerCase() && x.senha === senha,
  );
  if (!u) throw new HttpError(401, "Credenciais inválidas");
  return { token: `mock.${u.id}`, user: publicUser(u) };
}
export async function mockMe(token: string): Promise<SessionUser> {
  if (!/^mock\.[123]$/.test(token)) throw new HttpError(401, "Token inválido");
  const u = USERS.find((x) => `mock.${x.id}` === token);
  if (!u) throw new HttpError(401, "Token inválido");
  return publicUser(u);
}
export type { Role };

export async function mockLoginForRole(role: Role): Promise<LoginResponse> {
  const user = USERS.find((item) => item.role === role);
  if (!user) throw new HttpError(401, "Perfil inválido");
  return mockLogin(user.email, user.senha);
}
