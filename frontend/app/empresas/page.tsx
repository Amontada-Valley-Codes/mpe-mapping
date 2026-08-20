import { AppLayout } from "@/components/layout/app-layout";

export default function EmpresasPage() {
  return (
    <AppLayout titulo="Empresas">
      <div className="mx-auto w-full max-w-[1600px]">
        <h1 className="text-2xl font-bold tracking-tight">
          Empresas
        </h1>

        <p className="mt-1 text-sm text-muted-foreground">
          Encontre e analise Micro e Pequenas Empresas do Ceará.
        </p>
      </div>
    </AppLayout>
  );
}