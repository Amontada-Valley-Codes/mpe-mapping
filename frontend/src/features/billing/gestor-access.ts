import type { SessionUser } from "@/shared/types/auth";
export type SubscriptionStatus = "active" | "inactive" | "unknown";
export type GestorAccess = { premium: boolean; simulated: boolean };
export function hasGestorPremium(
  user: SessionUser | null,
  status: SubscriptionStatus,
) {
  return user?.role === "gestor" && status === "active";
}
