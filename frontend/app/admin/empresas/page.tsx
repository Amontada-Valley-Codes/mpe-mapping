import { AppLayout } from "@/components/layout/app-layout";
import { RoleGate } from "@/features/auth/components/role-gate";
import { EmpresasDiretorio } from "@/features/admin/components/empresas-diretorio";

const ADMIN_ROLES = ["ADMIN"] as const;

export default function AdminEmpresasPage() {
  return (
    <RoleGate allow={ADMIN_ROLES}>
      <AppLayout titulo="Empresas">
        <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-6">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Empresas</h1>

            <p className="mt-1 text-sm text-muted-foreground">
              Diretório completo de empresas cadastradas, independente do status. Clique em
              uma linha para ver o histórico de decisões.
            </p>
          </div>

          <EmpresasDiretorio />
        </div>
      </AppLayout>
    </RoleGate>
  );
}
