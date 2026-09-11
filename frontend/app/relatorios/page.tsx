import { AppLayout } from "@/components/layout/app-layout";
import { RelatoriosContent } from "@/features/reports/components/relatorios-content";
export default function RelatoriosPage() {
  return (
    <AppLayout titulo="Relatórios">
      <div className="mx-auto w-full max-w-[1600px]">
        <RelatoriosContent />
      </div>
    </AppLayout>
  );
}