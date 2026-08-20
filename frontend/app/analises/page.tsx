import { AnalisesContent } from "@/components/analises/analises-content";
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