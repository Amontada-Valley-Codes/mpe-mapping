import "server-only";
import { z } from "zod";
import { env } from "@/shared/config/env";
import { PLAN, PLANS } from "@/shared/config/product";
import { http } from "@/shared/lib/http";
import { mockPlans } from "./mock-store";
import type { PlanoPublico } from "./rules";
import { planoPublicoSchema } from "./types";

export const FALLBACK_PLANS: PlanoPublico[] = [
  {
    codigo: "GESTOR",
    nome: "Gestor Público",
    precoMensal: PLANS.find((p) => p.role === "gestor")!.monthlyPrice,
  },
  { codigo: "EMPRESA", nome: "Empresa", precoMensal: PLAN.monthlyPrice },
];

/**
 * Preços que o site mostra. Se a API falhar, usa os de product.ts para a
 * página não ficar sem preço.
 */
export async function readPublicPlans(): Promise<PlanoPublico[]> {
  if (env.USE_MOCK_AUTH)
    return mockPlans.list().map(({ codigo, nome, precoMensal }) => ({
      codigo,
      nome,
      precoMensal,
    }));
  try {
    return z
      .object({ data: z.array(planoPublicoSchema) })
      .parse(await http("/planos", { signal: AbortSignal.timeout(10_000) }))
      .data;
  } catch {
    return FALLBACK_PLANS;
  }
}
