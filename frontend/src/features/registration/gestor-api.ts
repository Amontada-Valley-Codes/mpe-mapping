"use server";
import { env } from "@/shared/config/env";
import { startMockSession } from "@/features/auth/server/mock-session";
import { gestorRegistrationSchema } from "./schemas/gestor-schema";
export type GestorRegistrationState = {
  error?: string;
  fieldErrors?: Record<string, string>;
  success?: boolean;
};
export async function submitGestorRegistration(
  _: GestorRegistrationState,
  form: FormData,
): Promise<GestorRegistrationState> {
  if (!env.USE_MOCK_AUTH || !env.USE_MOCK_REGISTRATION)
    return { error: "Cadastro ainda indisponível." };
  const parsed = gestorRegistrationSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues)
      fieldErrors[String(issue.path[0])] ??= issue.message;
    return { fieldErrors };
  }
  try {
    await startMockSession("gestor");
    return { success: true };
  } catch {
    return { error: "Não foi possível iniciar seu acesso. Tente novamente." };
  }
}
