"use server";
import { requireRole } from "@/features/auth/server/session";
import { unavailable } from "@/shared/config/backend";
import { env } from "@/shared/config/env";
import type { Profile, DemoDocument } from "../store";
import { z } from "zod";
const profileSchema = z.object({
  name: z.string().min(3),
  cnpj: z.string().min(1),
  email: z.string().email(),
  phone: z.string(),
  cnae: z.string().regex(/^\d{7}$/),
  city: z.string().min(2),
  state: z.string().length(2),
  size: z.enum(["ME", "EPP", "Outros"]),
});
export async function saveProfile(profile: Profile) {
  await requireRole(["empresa"]);
  const data = profileSchema.parse(profile);
  if (env.USE_MOCK_AUTH) return data;
  return unavailable("Perfil da empresa");
}
export async function getAccount(): Promise<{
  profile: Profile;
  documents: DemoDocument[];
  paid: boolean;
  userId: string;
} | null> {
  await requireRole(["empresa"]);
  if (env.USE_MOCK_AUTH) return null;
  return unavailable("Conta da empresa");
}
export async function uploadDocument(form: FormData) {
  await requireRole(["empresa"]);
  const file = form.get("file");
  if (
    !(file instanceof File) ||
    !["application/pdf", "image/jpeg", "image/png"].includes(file.type) ||
    file.size > 10 * 1024 * 1024 ||
    file.size === 0
  )
    throw new Error("Envie um PDF, JPG ou PNG de até 10 MB.");
  const doc: DemoDocument = {
    name: file.name,
    size: file.size,
    status: "Em análise",
  };
  if (env.USE_MOCK_AUTH) return doc;
  return unavailable("Documentos");
}
export async function savePreferences(digest: boolean) {
  await requireRole(["empresa", "gestor", "admin"]);
  if (typeof digest !== "boolean") throw new Error("Preferência inválida");
  if (env.USE_MOCK_AUTH) return { digest };
  return unavailable("Conta da empresa");
}
