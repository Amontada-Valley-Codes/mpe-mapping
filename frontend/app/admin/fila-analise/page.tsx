import { AppLayout } from "@/components/layout/app-layout";
import { RoleGate } from "@/features/auth/components/role-gate";
import { FilaCuradoria } from "@/features/admin/components/fila-curadoria";

const ADMIN_ROLES = ["ADMIN"] as const;

export default function AdminFilaAnalisePage() {
  return (
    <RoleGate allow={ADMIN_ROLES}>
      <AppLayout titulo="Fila de análise">
        <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-6">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Fila de análise</h1>

            <p className="mt-1 text-sm text-muted-foreground">
              Empresas cadastradas aguardando ou já submetidas a decisão administrativa.
              A decisão de liberar ou suspender é sempre humana — nunca automática.
            </p>
          </div>

          <FilaCuradoria />
        </div>
      </AppLayout>
    </RoleGate>
  );
}
