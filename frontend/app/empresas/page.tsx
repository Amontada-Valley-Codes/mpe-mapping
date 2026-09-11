import { EmpresasContent } from "@/features/companies/components/empresas-content";
import { AppLayout } from "@/components/layout/app-layout";

export default function EmpresasPage() {
  return (
    <AppLayout titulo="Empresas">
      <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Empresas
          </h1>

          <p className="mt-1 text-sm text-muted-foreground">
            Encontre e analise Micro e Pequenas Empresas do Ceará.
          </p>
        </div>

        <EmpresasContent />
      </div>
    </AppLayout>
  );
}