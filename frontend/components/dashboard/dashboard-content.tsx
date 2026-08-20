"use client";

import { useMemo, useState } from "react";
import { Building2, Landmark, MapPinned, Percent } from "lucide-react";

import { DashboardFilters } from "@/components/dashboard/dashboard-filters";
import { MetricCard } from "@/components/dashboard/metric-card";
import { ChartMunicipios } from "@/components/dashboard/chart-municipios";
import { ChartSetores } from "@/components/dashboard/chart-setores";
import { RecentCompanies } from "@/components/dashboard/recent-companies";

import { empresasMock } from "@/mocks/empresas.mock";
import { RankingMunicipios } from "../analises/ranking-municipios";

type Filtros = {
  municipio: string;
  ano: string;
};

const filtrosIniciais: Filtros = {
  municipio: "todos",
  ano: "2026",
};

export function DashboardContent() {
  // Valores selecionados nos campos
  const [municipio, setMunicipio] = useState(filtrosIniciais.municipio);

  const [ano, setAno] = useState(filtrosIniciais.ano);

  // Valores realmente aplicados
  const [filtrosAplicados, setFiltrosAplicados] =
    useState<Filtros>(filtrosIniciais);

  const empresasFiltradas = useMemo(() => {
    return empresasMock.filter((empresa) => {
      const correspondeMunicipio =
        filtrosAplicados.municipio === "todos" ||
        empresa.municipio === filtrosAplicados.municipio;

      /*
       * O filtro de ano ainda não é aplicado ao empresasMock,
       * porque o mock atual não possui campo "ano".
       *
       * Quando a API da turma de Dados estiver pronta,
       * filtrosAplicados.ano será enviado na requisição.
       */

      return correspondeMunicipio;
    });
  }, [filtrosAplicados]);

  const totalEmpresas = empresasFiltradas.length;

  const totalMunicipios = new Set(
    empresasFiltradas.map((empresa) => empresa.municipio),
  ).size;

  const totalValor = empresasFiltradas.reduce(
    (acc, empresa) => acc + empresa.valorRelacionado,
    0,
  );

  function aplicarFiltros() {
    setFiltrosAplicados({
      municipio,
      ano,
    });

    // Depois, com a API:
    //
    // buscarDashboard({
    //   municipio,
    //   ano,
    // });
  }

  function limparFiltros() {
    setMunicipio(filtrosIniciais.municipio);
    setAno(filtrosIniciais.ano);

    setFiltrosAplicados(filtrosIniciais);
  }

  return (
    <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Visão geral</h1>

        <p className="mt-1 text-sm text-muted-foreground">
          Acompanhe os principais indicadores das Micro e Pequenas Empresas.
        </p>
      </div>

      <DashboardFilters
        municipio={municipio}
        ano={ano}
        onMunicipioChange={setMunicipio}
        onAnoChange={setAno}
        onAplicar={aplicarFiltros}
        onLimpar={limparFiltros}
      />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          titulo="MPEs encontradas"
          valor={totalEmpresas.toLocaleString("pt-BR")}
          descricao="resultado dos filtros"
          icon={Building2}
        />

        <MetricCard
          titulo="Municípios"
          valor={totalMunicipios.toString()}
          descricao="municípios encontrados"
          icon={MapPinned}
        />

        <MetricCard
          titulo="Valor das despesas com MPEs"
          valor={totalValor.toLocaleString("pt-BR", {
            style: "currency",
            currency: "BRL",
          })}
          descricao={`valor relacionado em ${filtrosAplicados.ano}`}
          icon={Landmark}
        />

        <MetricCard
          titulo="Participação das MPEs"
          valor="38%"
          descricao={`das despesas analisadas em ${filtrosAplicados.ano}`}
          icon={Percent}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <ChartMunicipios empresas={empresasFiltradas} />

        <ChartSetores empresas={empresasFiltradas} />
      </div>

      {/* <RecentCompanies empresas={empresasFiltradas} /> */}
      <RankingMunicipios empresas={empresasFiltradas} />
    </div>
  );
}
