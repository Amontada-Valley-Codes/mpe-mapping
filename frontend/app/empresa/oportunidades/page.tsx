import { EmpresaLayout } from "@/components/layout/empresa-layout";
import { EmpresaOportunidadesContent } from "@/features/opportunities/components/empresa-oportunidades-content";

export default function EmpresaOportunidadesPage() {
  return (
    <EmpresaLayout titulo="Oportunidades">
      <div className="mx-auto w-full max-w-[1600px]">
        <EmpresaOportunidadesContent />
      </div>
    </EmpresaLayout>
  );
}