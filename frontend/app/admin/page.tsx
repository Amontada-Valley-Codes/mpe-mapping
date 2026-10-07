import { AppLayout } from "@/components/layout/app-layout";
import { RoleGate } from "@/features/auth/components/role-gate";
import { AdminOverviewContent } from "@/features/admin/components/admin-overview-content";

const ADMIN_ROLES = ["ADMIN"] as const;

export default function AdminPage() {
  return (
    <RoleGate allow={ADMIN_ROLES}>
      <AppLayout titulo="Administração">
        <AdminOverviewContent />
      </AppLayout>
    </RoleGate>
  );
}
