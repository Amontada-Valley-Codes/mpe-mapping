import { AppLayout } from "@/components/layout/app-layout";
import { MapaContent } from "@/features/map/components/mapa-content";

export default function MapaPage() {
  return (
    <AppLayout titulo="Mapa">
      <div className="mx-auto w-full max-w-[1600px]">
        <MapaContent />
      </div>
    </AppLayout>
  );
}