import { requireRole } from "@/features/auth/server/session";
import { DashboardShell } from "@/shared/layouts/DashboardShell";

export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireRole(["admin"]);
  return (
    <DashboardShell user={user}>
      {children}
    </DashboardShell>
  );
}
