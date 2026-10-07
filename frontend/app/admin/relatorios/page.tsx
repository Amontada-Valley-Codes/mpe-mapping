import { AppLayout } from "@/components/layout/app-layout";
import { RoleGate } from "@/features/auth/components/role-gate";
import { AdminRelatorios } from "@/features/admin/components/admin-relatorios";

const ADMIN_ROLES = ["ADMIN"] as const;

export default function AdminRelatoriosPage() {
  return (
    <RoleGate allow={ADMIN_ROLES}>
      <AppLayout titulo="Relatórios">
        <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-6">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Relatórios</h1>

            <p className="mt-1 text-sm text-muted-foreground">
              Exportações administrativas. Relatórios não são um módulo de navegação
              separado para o público — aqui são uma ferramenta interna da administração.
            </p>
          </div>

          <AdminRelatorios />
        </div>
      </AppLayout>
    </RoleGate>
  );
}
