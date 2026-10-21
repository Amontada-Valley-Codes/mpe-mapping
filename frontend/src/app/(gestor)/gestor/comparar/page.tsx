import { GestorCompare } from "@/features/analytics/components/gestor/GestorCompare";
import { getGestorAccess } from "@/features/billing/server/gestor-access";
import { PremiumNotice } from "@/features/billing/components/PremiumPrompt";
export const metadata = { title: "Comparar municípios" };
export default async function Page() {
  const access = await getGestorAccess();
  return access.premium ? <GestorCompare access={access} /> : <PremiumNotice />;
}
