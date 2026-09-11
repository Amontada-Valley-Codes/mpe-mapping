"use client";

import { useMemo, useState } from "react";
import {
  Building2,
  ChartNoAxesCombined,
  MapPinned,
  Percent,
} from "lucide-react";

import { empresasMock } from "@/features/companies/mocks/empresas.mock";

import { AnalisesFilters } from "@/features/analytics/components/analysis/analises-filters";
import { ChartPorte } from "@/features/analytics/components/analysis/chart-porte";
import { RankingMunicipios } from "@/features/analytics/components/analysis/ranking-municipios";
import { MetricCard } from "@/components/shared/metric-card";
import { ChartValoresSetor } from "@/features/analytics/components/analysis/chart-valores-setor";

export function AnalisesContent() {
  const [municipio, setMunicipio] = useState("todos");
  const [setor, setSetor] = useState("todos");
  const [porte, setPorte] = useState("todos");

  const empresasFiltradas = useMemo(() => {
    return empresasMock.filter((empresa) => {
      const municipioValido =
        municipio === "todos" || empresa.municipio === municipio;

      const setorValido = setor === "todos" || empresa.setor === setor;

      const porteValido = porte === "todos" || empresa.porte === porte;

      return municipioValido && setorValido && porteValido;
    });
  }, [municipio, setor, porte]);

  const totalEmpresas = empresasFiltradas.length;

  const totalMunicipios = new Set(
    empresasFiltradas.map((empresa) => empresa.municipio),
  ).size;

  const totalValor = empresasFiltradas.reduce(
    (total, empresa) => total + empresa.valorRelacionado,
    0,
  );

  const participacao =
    empresasMock.length > 0
      ? Math.round((empresasFiltradas.length / empresasMock.length) * 100)
      : 0;

  function limparFiltros() {
    setMunicipio("todos");
    setSetor("todos");
    setPorte("todos");
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Análises</h1>

        <p className="mt-1 text-sm text-muted-foreground">
          Explore indicadores e comparações das Micro e Pequenas Empresas.
        </p>
      </div>

      <AnalisesFilters
        municipio={municipio}
        setor={setor}
        porte={porte}
        onMunicipioChange={setMunicipio}
        onSetorChange={setSetor}
        onPorteChange={setPorte}
        onLimpar={limparFiltros}
      />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          titulo="Empresas analisadas"
          valor={totalEmpresas.toLocaleString("pt-BR")}
          descricao="resultado dos filtros"
          icon={Building2}
        />

        <MetricCard
          titulo="Municípios"
          valor={totalMunicipios.toString()}
          descricao="municípios presentes"
          icon={MapPinned}
        />

        <MetricCard
          titulo="Valor relacionado"
          valor={totalValor.toLocaleString("pt-BR", {
            style: "currency",
            currency: "BRL",
          })}
          descricao="soma dos valores analisados"
          icon={ChartNoAxesCombined}
        />

        <MetricCard
          titulo="Participação"
          valor={`${participacao}%`}
          descricao="do conjunto total de empresas"
          icon={Percent}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <ChartValoresSetor empresas={empresasFiltradas} />

        <ChartPorte empresas={empresasFiltradas} />
      </div>

      <RankingMunicipios empresas={empresasFiltradas} />
    </div>
  );
}
