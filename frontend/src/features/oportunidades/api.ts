"use server";
import { z } from "zod";
import { getToken, requireRole } from "@/features/auth/server/session";
import { env } from "@/shared/config/env";
import { unavailable } from "@/shared/config/backend";
import { http } from "@/shared/lib/http";
import { csrfHeaders } from "@/features/auth/server/csrf";
import { buildOpportunityFixtures } from "./fixtures";
import type { Opportunity } from "./types";

const idsSchema = z.object({ data: z.array(z.string()) });
const ID = /^[\w.:/-]{1,120}$/;

async function authed() {
  return { token: (await getToken()) ?? undefined };
}

export async function getOpportunities(): Promise<Opportunity[]> {
  await requireRole(["empresa"]);
  if (env.USE_MOCK_AUTH) return buildOpportunityFixtures();
  return unavailable("Oportunidades");
}
export async function setOpportunitySaved(id: string, saved: boolean) {
  await requireRole(["empresa"]);
  if (!ID.test(id) || typeof saved !== "boolean")
    throw new Error("Dados inválidos.");
  if (env.USE_MOCK_AUTH) return { saved };
  await http(`/empresa/acompanhadas/${encodeURIComponent(id)}`, {
    method: saved ? "PUT" : "DELETE",
    headers: await csrfHeaders(),
  });
  return { saved };
}
export async function getSavedOpportunities(): Promise<string[]> {
  await requireRole(["empresa"]);
  if (env.USE_MOCK_AUTH) return [];
  return idsSchema.parse(await http("/empresa/acompanhadas", await authed()))
    .data;
}
/** Leva para o servidor as acompanhadas que estavam só no navegador. */
export async function importSavedOpportunities(ids: string[]) {
  await requireRole(["empresa"]);
  const valid = [...new Set(ids)].filter((id) => ID.test(id)).slice(0, 500);
  if (env.USE_MOCK_AUTH) return valid;
  return idsSchema.parse(
    await http("/empresa/acompanhadas/importar", {
      method: "POST",
      body: { ids: valid },
      headers: await csrfHeaders(),
    }),
  ).data;
}
