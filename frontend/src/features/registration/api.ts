"use server";
import { startMockSession } from "@/features/auth/server/mock-session";
import { z } from "zod";
import { env } from "@/shared/config/env";
import { unavailable } from "@/shared/config/backend";
import { requireRole } from "@/features/auth/server/session";
import {
  createRegistrationSchema,
  cnaesStepSchema,
} from "./schemas/registration-schemas";
import type { RegistrationResult } from "./types";
const extraSchema = z.object({
  name: z.string().min(3),
  city: z.string().min(2),
  state: z.string().regex(/^[A-Z]{2}$/),
  size: z.enum(["ME", "EPP", "Outros"]),
});
export async function submitRegistration(
  form: FormData,
): Promise<RegistrationResult> {
  if (!env.USE_MOCK_AUTH || !env.USE_MOCK_REGISTRATION)
    return unavailable("Cadastro");
  createRegistrationSchema.parse(Object.fromEntries(form));
  extraSchema.parse(Object.fromEntries(form));
  cnaesStepSchema.parse({ cnaes: [String(form.get("cnae"))] });
  const file = form.get("document");
  if (
    !(file instanceof File) ||
    file.size === 0 ||
    file.size > 10 * 1024 * 1024 ||
    !["application/pdf", "image/jpeg", "image/png"].includes(file.type)
  )
    throw new Error("Documento inválido.");
  if (env.USE_MOCK_AUTH && env.USE_MOCK_REGISTRATION) {
    await startMockSession("empresa");
    const scenario = form.get("scenario");
    return {
      id: "demo-registration",
      status:
        scenario === "pendencia"
          ? "pendencia"
          : scenario === "revisao_manual"
            ? "revisao_manual"
            : "validado",
    };
  }
  return unavailable("Cadastro");
}
export async function checkRegistration(): Promise<RegistrationResult> {
  await requireRole(["empresa"]);
  if (env.USE_MOCK_AUTH) return { id: "demo-registration", status: "validado" };
  return unavailable("Validação cadastral");
}
