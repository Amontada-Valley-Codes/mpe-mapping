"use server";
import { env } from "@/shared/config/env";
import { startMockSession } from "@/features/auth/server/mock-session";
import { gestorRegistrationSchema } from "./schemas/gestor-schema";
export type GestorRegistrationState = { error?: string; success?: boolean };
export async function submitGestorRegistration(
  _: GestorRegistrationState,
  form: FormData,
): Promise<GestorRegistrationState> {
  if (!env.USE_MOCK_AUTH || !env.USE_MOCK_REGISTRATION)
    return { error: "Cadastro ainda indisponível." };
  const parsed = gestorRegistrationSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  await startMockSession("gestor");
  return { success: true };
}
