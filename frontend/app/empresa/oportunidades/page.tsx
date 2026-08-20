import { EmpresaLayout } from "@/components/empresa/empresa-layout";
import { EmpresaOportunidadesContent } from "@/components/empresa/empresa-oportunidades-content";

export default function EmpresaOportunidadesPage() {
  return (
    <EmpresaLayout titulo="Oportunidades">
      <div className="mx-auto w-full max-w-[1600px]">
        <EmpresaOportunidadesContent />
      </div>
    </EmpresaLayout>
  );
}