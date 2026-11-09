import { z } from "zod";
import type { SessionUser, Role } from "@/shared/types/auth";
const userSchema = z.object({
  data: z.object({
    id: z.string().min(1),
    perfil: z.enum(["ADMIN", "GESTOR", "MPE", "CADASTRADO"]),
    status: z.string().optional(),
    nome: z.string().optional(),
    email: z.string().optional(),
    // O cadastro leve guarda como codigoMunicipio; aceita os dois nomes.
    codigoMunicipio: z.string().regex(/^[\w-]{1,10}$/).nullish(),
    municipioCodigo: z.string().regex(/^[\w-]{1,10}$/).nullish(),
    municipioNome: z.string().max(120).nullish(),
  }),
});
const roles: Record<string, Role> = {
  ADMIN: "admin",
  GESTOR: "gestor",
  MPE: "empresa",
  CADASTRADO: "cadastrado",
};
const names = {
  admin: "Administrador",
  gestor: "Gestor Público",
  empresa: "Empresa",
  cadastrado: "Conta grátis",
};
export class SessionContractError extends Error {
  constructor() {
    super(
      "O serviço não confirmou os dados da sessão. Tente novamente mais tarde.",
    );
  }
}
export function parseSession(response: unknown): SessionUser {
  const parsed = userSchema.safeParse(response);
  if (!parsed.success) throw new SessionContractError();
  const user = parsed.data.data;
  if (user.status && user.status !== "ATIVO") throw new SessionContractError();
  const role = roles[user.perfil];
  return {
    id: user.id,
    role,
    nome: user.nome || names[role],
    email: user.email || "",
    ...((user.codigoMunicipio ?? user.municipioCodigo)
      ? { municipioCodigo: (user.codigoMunicipio ?? user.municipioCodigo)! }
      : {}),
    ...(user.municipioNome ? { municipioNome: user.municipioNome } : {}),
  };
}
export const SESSION_COOKIES = ["access_token", "refresh_token"] as const;
export function readSessionCookies(headers: Headers) {
  const result: Record<string, string> = {};
  for (const header of headers.getSetCookie()) {
    const pair = header.split(";", 1)[0];
    const separator = pair.indexOf("=");
    const name = pair.slice(0, separator);
    const value = pair.slice(separator + 1);
    if (SESSION_COOKIES.some((allowed) => allowed === name) && value)
      result[name] = value;
  }
  return result;
}

export interface LoginResponse {
  token: string;
  user: SessionUser;
}
