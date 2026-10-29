"use server";
import { z } from "zod";
import { getToken, requireRole } from "@/features/auth/server/session";
import { env } from "@/shared/config/env";
import { unavailable } from "@/shared/config/backend";
import { http } from "@/shared/lib/http";
import { csrfHeaders } from "@/features/auth/server/csrf";
import { buildOpportunityFixtures } from "./fixtures";
import type { Opportunity } from "./types";

// /alertas/acompanhadas (módulo de alertas, por empresa): a oportunidade é
// identificada pelo número de controle do PNCP.
const acompanhadasSchema = z.object({
  data: z.object({ numerosControlePncp: z.array(z.string()) }),
});
const ID = /^[\w.:/-]{1,120}$/;
const NUMERO_CONTROLE_PNCP = /^\d{14}-\d{1,3}-\d{1,10}\/\d{4}$/;
/** Limite de acompanhadas por empresa no backend. */
const LIMITE_ACOMPANHADAS = 100;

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
  if (saved)
    await http("/alertas/acompanhadas", {
      method: "POST",
      body: { numeroControlePncp: id },
      headers: await csrfHeaders(),
    });
  else
    await http(
      `/alertas/acompanhadas?numeroControlePncp=${encodeURIComponent(id)}`,
      { method: "DELETE", headers: await csrfHeaders() },
    );
  return { saved };
}
export async function getSavedOpportunities(): Promise<string[]> {
  await requireRole(["empresa"]);
  if (env.USE_MOCK_AUTH) return [];
  return acompanhadasSchema.parse(
    await http("/alertas/acompanhadas", await authed()),
  ).data.numerosControlePncp;
}
/** Leva para o servidor as acompanhadas que estavam só no navegador. */
export async function importSavedOpportunities(ids: string[]) {
  await requireRole(["empresa"]);
  const valid = [...new Set(ids)].filter((id) => ID.test(id)).slice(0, 500);
  if (env.USE_MOCK_AUTH) return valid;
  // Não há rota de importação: acompanha um por um. Só números do PNCP valem.
  const headers = await csrfHeaders();
  for (const id of valid
    .filter((v) => NUMERO_CONTROLE_PNCP.test(v))
    .slice(0, LIMITE_ACOMPANHADAS))
    await http("/alertas/acompanhadas", {
      method: "POST",
      body: { numeroControlePncp: id },
      headers,
    }).catch(() => undefined);
  return getSavedOpportunities();
}
