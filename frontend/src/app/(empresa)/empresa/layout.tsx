import { requireRole } from "@/features/auth/server/session";
import { logoutAction } from "@/features/auth/server/actions";
import { DashboardShell } from "@/shared/layouts/DashboardShell";

export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireRole(["empresa"]);
  return (
    <DashboardShell user={user} onLogout={logoutAction}>
      {children}
    </DashboardShell>
  );
}
