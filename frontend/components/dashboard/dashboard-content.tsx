"use client";

import { useMemo, useState } from "react";
import { Building2, Landmark, MapPinned, Percent } from "lucide-react";

import { DashboardFilters } from "@/components/dashboard/dashboard-filters";
import { MetricCard } from "@/components/dashboard/metric-card";
import { ChartMunicipios } from "@/components/dashboard/chart-municipios";
import { ChartSetores } from "@/components/dashboard/chart-setores";
import { RecentCompanies } from "@/components/dashboard/recent-companies";

import { empresasMock } from "@/mocks/empresas.mock";

type Filtros = {
  municipio: string;
  setor: string;
  porte: string;
  natureza: string;
};

const filtrosIniciais: Filtros = {
  municipio: "todos",
  setor: "todos",
  porte: "todos",
  natureza: "todas",
};

export function DashboardContent() {
  // Valores selecionados nos campos
  const [municipio, setMunicipio] = useState("todos");
  const [setor, setSetor] = useState("todos");
  const [porte, setPorte] = useState("todos");
  const [natureza, setNatureza] = useState("todas");

  // Valores realmente aplicados
  const [filtrosAplicados, setFiltrosAplicados] =
    useState<Filtros>(filtrosIniciais);

  const empresasFiltradas = useMemo(() => {
    return empresasMock.filter((empresa) => {
      const correspondeMunicipio =
        filtrosAplicados.municipio === "todos" ||
        empresa.municipio === filtrosAplicados.municipio;

      const correspondeSetor =
        filtrosAplicados.setor === "todos" ||
        empresa.setor === filtrosAplicados.setor;

      const correspondePorte =
        filtrosAplicados.porte === "todos" ||
        empresa.porte === filtrosAplicados.porte;

      const correspondeNatureza =
        filtrosAplicados.natureza === "todas" ||
        empresa.naturezaDespesa === filtrosAplicados.natureza;

      return (
        correspondeMunicipio &&
        correspondeSetor &&
        correspondePorte &&
        correspondeNatureza
      );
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
      setor,
      porte,
      natureza,
    });
  }

  function limparFiltros() {
    setMunicipio("todos");
    setSetor("todos");
    setPorte("todos");
    setNatureza("todas");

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
        setor={setor}
        porte={porte}
        natureza={natureza}
        onMunicipioChange={setMunicipio}
        onSetorChange={setSetor}
        onPorteChange={setPorte}
        onNaturezaChange={setNatureza}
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
          descricao="valor relacionado"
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
        <ChartMunicipios empresas={empresasFiltradas} />
        <ChartSetores empresas={empresasFiltradas} />
      </div>

      <RecentCompanies empresas={empresasFiltradas} />
    </div>
  );
}
