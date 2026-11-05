"use server";
import { startMockSession, persistMockSession } from "./mock-session";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { authApi } from "@/features/auth/api/auth.api";
import { SessionContractError } from "@/features/auth/api/contracts";
import { COOKIE_NAME, ROLE_HOME } from "@/shared/config/routes";
import { env } from "@/shared/config/env";
import { HttpError } from "@/shared/lib/http";
import { safeNext } from "@/features/auth/next-path";

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("E-mail inválido"),
  senha: z.string().min(1, "Informe a senha"),
});
export type LoginState = { error?: string } | undefined;
function loginError(error: unknown): LoginState {
  if (error instanceof SessionContractError) return { error: error.message };
  if (error instanceof HttpError) {
    if (error.status === 401)
      return { error: "E-mail ou senha incorretos, ou acesso indisponível." };
    // Conta grátis que ainda não confirmou o e-mail: o backend explica.
    if (error.status === 403) return { error: error.message };
    if (error.status === 429)
      return {
        error:
          "Muitas tentativas. Aguarde um minuto antes de tentar novamente.",
      };
  }
  return { error: "Não foi possível entrar. Tente novamente." };
}
export async function loginAction(
  _: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const parsed = loginSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  let home: string;
  try {
    const { token, user } = await authApi.login(
      parsed.data.email,
      parsed.data.senha,
    );
    if (env.USE_MOCK_AUTH) await persistMockSession(token);
    else (await cookies()).delete(COOKIE_NAME);
    home = safeNext(formData.get("next")) ?? ROLE_HOME[user.role];
  } catch (error) {
    return loginError(error);
  }
  redirect(home);
}
export async function refreshSessionAction(
  previous: LoginState,
): Promise<LoginState> {
  void previous;
  let home: string;
  try {
    const user = await authApi.refresh();
    home = ROLE_HOME[user.role];
  } catch (error) {
    return loginError(error);
  }
  redirect(home);
}
export async function logoutAction() {
  await authApi.logout();
  (await cookies()).delete(COOKIE_NAME);
  redirect("/login");
}
export async function demoLoginAction(formData: FormData) {
  if (!env.USE_MOCK_AUTH) throw new Error("Demonstração indisponível.");
  const role = z
    .enum(["empresa", "gestor", "admin", "cadastrado"])
    .parse(formData.get("role"));
  await startMockSession(role);
  redirect(safeNext(formData.get("next")) ?? ROLE_HOME[role]);
}
