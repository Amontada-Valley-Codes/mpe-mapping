"use server";
import { requireRole } from "@/features/auth/server/session";
import { unavailable } from "@/shared/config/backend";
import type { ContractRecord } from "./types";
// No individual-contract endpoint is available. Mock authentication must not supply analytics.
export async function getContracts(): Promise<ContractRecord[]> {
  await requireRole(["gestor"]);
  return unavailable("Consulta individual de contratações");
}
export async function getPublicContracts(): Promise<ContractRecord[]> {
  return unavailable("Consulta individual de contratações");
}
