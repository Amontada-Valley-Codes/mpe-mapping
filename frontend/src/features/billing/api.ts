"use server";
import { requireRole } from "@/features/auth/server/session";
import { env } from "@/shared/config/env";
import { unavailable } from "@/shared/config/backend";
export async function beginCheckout(
  method: "pix" | "card",
): Promise<{ status: "demo_confirmed" | "pending"; url?: string }> {
  await requireRole(["empresa"]);
  if (!["pix", "card"].includes(method))
    throw new Error("Forma de pagamento inválida");
  if (env.USE_MOCK_AUTH) return { status: "demo_confirmed" };
  return unavailable("Assinatura e pagamento");
}
