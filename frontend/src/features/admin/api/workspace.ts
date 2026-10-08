"use server";
import { requireRole } from "@/features/auth/server/session";
import { env } from "@/shared/config/env";
import { unavailable } from "@/shared/config/backend";
import { adminCompanies, adminUsers, type AdminCompany } from "../fixtures";
import { z } from "zod";
export async function getAdminWorkspace(): Promise<{
  companies: AdminCompany[];
  users: typeof adminUsers;
}> {
  await requireRole(["admin"]);
  if (env.USE_MOCK_AUTH)
    return { companies: adminCompanies, users: adminUsers };
  return unavailable("Administração");
}
export async function reviewCompany(input: {
  id: string;
  status: string;
  reason: string;
}) {
  await requireRole(["admin"]);
  const data = z
    .object({
      id: z.string().min(1),
      status: z.enum(["Validado manualmente", "Aguardando correção"]),
      reason: z.string().trim().min(10),
    })
    .parse(input);
  if (env.USE_MOCK_AUTH) return data;
  return unavailable("Revisão documental");
}
export async function updateUser(id: string, status: "Ativo" | "Suspenso") {
  await requireRole(["admin"]);
  if (!id || !["Ativo", "Suspenso"].includes(status))
    throw new Error("Dados inválidos");
  if (env.USE_MOCK_AUTH) return { id, status };
  return unavailable("Gestão de usuários");
}
