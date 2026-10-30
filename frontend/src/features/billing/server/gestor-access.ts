import "server-only";
import { cache } from "react";
import { getSession } from "@/features/auth/server/session";
import { env } from "@/shared/config/env";
import { mockAssinaturas } from "@/features/assinatura/mock-store";
import {
  hasGestorPremium,
  type GestorAccess,
  type SubscriptionStatus,
} from "../gestor-access";
// Temporary subscription fixture, separate from role authorization.
// Replace this adapter when the backend publishes a subscription contract.
const MOCK_SUBSCRIPTIONS: Record<string, SubscriptionStatus> = {
  "1": "active",
};
export const getGestorAccess = cache(async (): Promise<GestorAccess> => {
  const user = await getSession();
  // Com o backend, o perfil GESTOR já é a assinatura ativa: quem para de
  // pagar volta a ser conta grátis.
  const status: SubscriptionStatus = !user
    ? "unknown"
    : env.USE_MOCK_AUTH
      ? mockAssinaturas.virouGestor(user.id)
        ? "active"
        : (MOCK_SUBSCRIPTIONS[user.id] ?? "inactive")
      : user.role === "gestor"
        ? "active"
        : "inactive";
  const premium = hasGestorPremium(user, status);
  return { premium, simulated: premium && env.USE_MOCK_AUTH };
});
export async function requireGestorPremium() {
  if (!(await getGestorAccess()).premium)
    throw new Error(
      "Este recurso exige uma assinatura ativa do plano Gestor Público.",
    );
}
