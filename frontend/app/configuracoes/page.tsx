import { AppLayout } from "@/components/layout/app-layout";
import { RoleGate } from "@/features/auth/components/role-gate";
import { ConfiguracoesContent } from "@/features/settings/components/configuracoes-content";

const AUTHENTICATED_ROLES = [
  "ADMIN",
  "EMPRESA",
] as const;

export default function ConfiguracoesPage() {
  return (
    <RoleGate allow={AUTHENTICATED_ROLES}>
      <AppLayout titulo="Configurações">
        <div className="mx-auto w-full max-w-[1600px]">
          <ConfiguracoesContent />
        </div>
      </AppLayout>
    </RoleGate>
  );
}