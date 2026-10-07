import { AppLayout } from "@/components/layout/app-layout";
import { RoleGate } from "@/features/auth/components/role-gate";
import { AdminMapa } from "@/features/admin/components/admin-mapa";

const ADMIN_ROLES = ["ADMIN"] as const;

export default function AdminMapaPage() {
  return (
    <RoleGate allow={ADMIN_ROLES}>
      <AppLayout titulo="Mapa">
        <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-6">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Mapa</h1>

            <p className="mt-1 text-sm text-muted-foreground">
              Distribuição geográfica das empresas cadastradas, por município de interesse.
              Uso interno da administração — o módulo público continua sem mapa, conforme
              definido para a experiência principal.
            </p>
          </div>

          <AdminMapa />
        </div>
      </AppLayout>
    </RoleGate>
  );
}
