"use server";
import { startMockSession } from "@/features/auth/server/mock-session";
import {
  companyDetailsSchema,
  companyProfileSchema,
  documentError,
} from "./schemas/company-schema";
import { env } from "@/shared/config/env";
import { unavailable } from "@/shared/config/backend";
import { requireRole } from "@/features/auth/server/session";
import {
  responsibleStepSchema,
  cnaesStepSchema,
} from "./schemas/registration-schemas";
import type { RegistrationResult } from "./types";

export async function submitRegistration(
  form: FormData,
): Promise<RegistrationResult> {
  if (!env.USE_MOCK_AUTH || !env.USE_MOCK_REGISTRATION)
    return unavailable("Cadastro");
  const values = Object.fromEntries(form);
  responsibleStepSchema.parse(values);
  companyDetailsSchema.parse(values);
  companyProfileSchema.parse(values);
  cnaesStepSchema.parse({ cnaes: String(form.get("cnae")).split(",") });
  const file = form.get("document");
  if (!(file instanceof File) || documentError(file))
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
