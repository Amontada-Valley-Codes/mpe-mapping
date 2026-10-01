import { EmpresaLayout } from "@/components/layout/empresa-layout";
import { EmpresaPerfilContent } from "@/features/account/components/empresa-perfil-content";

export default function EmpresaPerfilPage() {
  return (
    <EmpresaLayout titulo="Minha empresa">
      <div className="mx-auto w-full max-w-[1600px]">
        <EmpresaPerfilContent />
      </div>
    </EmpresaLayout>
  );
}