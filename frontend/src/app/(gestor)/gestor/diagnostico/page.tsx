import { PremiumAnalytics } from "@/features/analytics/components/PremiumAnalytics";
import { getGestorAccess } from "@/features/billing/server/gestor-access";
import { PremiumNotice } from "@/features/billing/components/PremiumPrompt";
export const metadata = { title: "Qualidade dos dados" };
export default async function Page() { const access = await getGestorAccess(); return access.premium ? <PremiumAnalytics access={access} section="diagnostics"/> : <PremiumNotice/>; }
