import { EmpresaLayout } from "@/components/empresa/empresa-layout";
import { EmpresaPerfilContent } from "@/components/empresa/empresa-perfil-content";

export default function EmpresaPerfilPage() {
  return (
    <EmpresaLayout titulo="Minha empresa">
      <div className="mx-auto w-full max-w-[1600px]">
        <EmpresaPerfilContent />
      </div>
    </EmpresaLayout>
  );
}