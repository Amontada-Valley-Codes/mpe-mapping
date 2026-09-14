import { AppLayout } from "@/components/layout/app-layout";
import { RoleGate } from "@/features/auth/components/role-gate";
import { EditaisContent } from "@/features/opportunities/components/editais-content";

const EMPRESA_ROLES = ["EMPRESA"] as const;

export default function EditaisPage() {
  return (
    <RoleGate allow={EMPRESA_ROLES}>
      <AppLayout titulo="Editais">
        <div className="mx-auto w-full max-w-[1600px]">
          <EditaisContent />
        </div>
      </AppLayout>
    </RoleGate>
  );
}