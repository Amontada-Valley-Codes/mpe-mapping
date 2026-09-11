import { ConfiguracoesContent } from "@/features/settings/components/configuracoes-content";
import { AppLayout } from "@/components/layout/app-layout";

export default function ConfiguracoesPage() {
  return (
    <AppLayout titulo="Configurações">
      <div className="mx-auto w-full max-w-[1600px]">
        <ConfiguracoesContent />
      </div>
    </AppLayout>
  );
}