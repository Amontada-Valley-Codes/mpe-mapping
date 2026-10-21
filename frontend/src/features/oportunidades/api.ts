"use server";
import { requireRole } from "@/features/auth/server/session";
import { env } from "@/shared/config/env";
import { unavailable } from "@/shared/config/backend";
import { buildOpportunityFixtures } from "./fixtures";
import type { Opportunity } from "./types";
export async function getOpportunities(): Promise<Opportunity[]> {
  await requireRole(["empresa"]);
  if (env.USE_MOCK_AUTH) return buildOpportunityFixtures();
  return unavailable("Oportunidades");
}
export async function setOpportunitySaved(id: string, saved: boolean) {
  await requireRole(["empresa"]);
  if (!id || typeof saved !== "boolean") throw new Error("Dados inválidos.");
  if (env.USE_MOCK_AUTH) return { saved };
  return unavailable("Acompanhamento");
}
export async function getSavedOpportunities(): Promise<string[]> {
  await requireRole(["empresa"]);
  if (env.USE_MOCK_AUTH) return [];
  return unavailable("Oportunidades acompanhadas");
}
