import { GestorMap } from "@/features/analytics/components/gestor/GestorMap";
import { getGestorAccess } from "@/features/billing/server/gestor-access";
import { PremiumNotice } from "@/features/billing/components/PremiumPrompt";
export const metadata = { title: "Mapa do Ceará" };
export default async function Page() {
  const access = await getGestorAccess();
  return access.premium ? <GestorMap /> : <PremiumNotice />;
}
