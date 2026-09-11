import { AnalisesContent } from "@/features/analytics/components/analysis/analises-content";
import { AppLayout } from "@/components/layout/app-layout";

export default function AnalisesPage() {
  return (
    <AppLayout titulo="Análises">
      <div className="mx-auto w-full max-w-[1600px]">
        <AnalisesContent />
      </div>
    </AppLayout>
  );
}