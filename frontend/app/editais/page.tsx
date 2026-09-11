import { EditaisContent } from "@/features/opportunities/components/editais-content";
import { AppLayout } from "@/components/layout/app-layout";

export default function EditaisPage() {
  return (
    <AppLayout titulo="Editais">
      <div className="mx-auto w-full max-w-[1600px]">
        <EditaisContent />
      </div>
    </AppLayout>
  );
}