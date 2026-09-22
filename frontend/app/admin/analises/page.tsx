import { ModuloAnalitico } from "@/features/analytics/components/modulo-analitico";
import { AppLayout } from "@/components/layout/app-layout";

export default function AnalisesPage() {
  return (
    <AppLayout titulo="Análises">
      <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Análises</h1>

          <p className="mt-1 text-sm text-muted-foreground">
            Explore em detalhe a participação de MPE e a origem dos fornecedores
            nas compras públicas municipais. Acesso aberto e gratuito — não é
            necessário cadastro.
          </p>
        </div>

        <ModuloAnalitico permitirExportacao />
      </div>
    </AppLayout>
  );
} 