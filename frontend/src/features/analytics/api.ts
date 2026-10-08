"use server";
import { requireRole } from "@/features/auth/server/session";
import { env } from "@/shared/config/env";
import { unavailable } from "@/shared/config/backend";
import { contractFixtures } from "./fixtures";
import type { ContractRecord } from "./types";
// Dados individuais existem apenas no ambiente de demonstração.
// Análises reais usam os contratos agregados de api/live.ts.
export async function getContracts(): Promise<ContractRecord[]> {
  await requireRole(["gestor"]);
  if (env.USE_MOCK_AUTH) return contractFixtures;
  return unavailable("Consulta individual de contratações");
}
export async function getPublicContracts(): Promise<ContractRecord[]> {
  if (env.USE_MOCK_AUTH)
    return contractFixtures.map((r) => ({
      ...r,
      company: "Fornecedor anonimizado",
    }));
  return unavailable("Consulta individual de contratações");
}
