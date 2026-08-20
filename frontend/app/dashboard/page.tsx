import { Building2, Landmark, MapPinned, Percent } from "lucide-react";

import { AppLayout } from "@/components/layout/app-layout";
import { DashboardFilters } from "@/components/dashboard/dashboard-filters";
import { MetricCard } from "@/components/dashboard/metric-card";
import { ChartMunicipios } from "@/components/dashboard/chart-municipios";
import { ChartSetores } from "@/components/dashboard/chart-setores";
import { RecentCompanies } from "@/components/dashboard/recent-companies";

export default function DashboardPage() {
  return (
    <AppLayout titulo="Dashboard">
      <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Visão geral</h1>

          <p className="mt-1 text-sm text-muted-foreground">
            Acompanhe os principais indicadores das Micro e Pequenas Empresas.
          </p>
        </div>

        <DashboardFilters />

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <MetricCard
            titulo="MPEs encontradas"
            valor="1.284"
            indicador="+12,5%"
            descricao="vs período anterior"
            icon={Building2}
          />

          <MetricCard
            titulo="Municípios"
            valor="32"
            indicador="+3"
            descricao="vs período anterior"
            icon={MapPinned}
          />

          <MetricCard
            titulo="Valor das despesas com MPEs"
            valor="R$ 4,21 mi"
            indicador="+8,7%"
            descricao="vs período anterior"
            icon={Landmark}
          />

          <MetricCard
            titulo="Participação das MPEs"
            valor="38%"
            descricao="das despesas analisadas"
            icon={Percent}
          />
        </div>

        <div className="grid gap-4 xl:grid-cols-2">
          <ChartMunicipios />
          <ChartSetores />
        </div>

        <RecentCompanies />
      </div>
    </AppLayout>
  );
}
