import { EmpresaDashboardContent } from "@/features/account/components/empresa-dashboard-content";
import { EmpresaLayout } from "@/components/layout/empresa-layout";

export default function EmpresaDashboardPage() {
  return (
    <EmpresaLayout titulo="Minha empresa">
      <div className="mx-auto w-full max-w-[1600px]">
        <EmpresaDashboardContent />
      </div>
    </EmpresaLayout>
  );
}