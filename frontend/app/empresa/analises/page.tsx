import { EmpresaLayout } from "@/components/layout/empresa-layout";
import { ModuloAnalitico } from "@/features/analytics/components/modulo-analitico";

export default function EmpresaAnalisesPage() {
  return (
    <EmpresaLayout titulo="Modo Analítico">
      <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Modo Analítico
          </h1>

          <p className="mt-1 text-sm text-muted-foreground">
            Explore os indicadores de compras públicas municipais.
          </p>
        </div>

        <ModuloAnalitico />
      </div>
    </EmpresaLayout>
  );
}