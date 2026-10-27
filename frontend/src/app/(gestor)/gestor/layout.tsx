import { GestorFiltersProvider } from "@/features/analytics/components/GestorFiltersContext";
import { getGestorAccess } from "@/features/billing/server/gestor-access";
import { PremiumNotice } from "@/features/billing/components/PremiumPrompt";
import { requireRole } from "@/features/auth/server/session";
import { logoutAction } from "@/features/auth/server/actions";
import { DashboardShell } from "@/shared/layouts/DashboardShell";

export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireRole(["gestor"]);
  const access = await getGestorAccess();
  return (
    <DashboardShell user={user} onLogout={logoutAction}>
      {access.premium ? <GestorFiltersProvider>{children}</GestorFiltersProvider> : <PremiumNotice />}
    </DashboardShell>
  );
}
