"use client";

import { useEffect, useState } from "react";
import { Building2, Landmark, Percent, Store } from "lucide-react";

import { DashboardFilters } from "@/components/dashboard/dashboard-filters";
import { MetricCard } from "@/components/dashboard/metric-card";
import { ChartPortes } from "@/components/dashboard/chart-portes";
import { ChartValoresPorPorte } from "@/components/dashboard/chart-valores-por-porte";

import { buscarAnalise } from "@/services/analise.service";

import {
  buscarGraficoColuna,
  buscarGraficoPizza,
  type GraficoPlotly,
} from "@/services/graficos.service";

import type { ResumoEmpresas } from "@/types/resumo-empresas";

type Filtros = {
  municipio: string;
  ano: string;
};

const filtrosIniciais: Filtros = {
  municipio: "todos",
  ano: "todos",
};

export function DashboardContent() {
  const [municipio, setMunicipio] = useState(filtrosIniciais.municipio);

  const [ano, setAno] = useState(filtrosIniciais.ano);

  const [filtrosAplicados, setFiltrosAplicados] =
    useState<Filtros>(filtrosIniciais);

  const [resumo, setResumo] = useState<ResumoEmpresas | null>(null);

  const [graficoPortes, setGraficoPortes] = useState<GraficoPlotly | null>(
    null,
  );

  const [graficoValores, setGraficoValores] = useState<GraficoPlotly | null>(
    null,
  );

  const [carregando, setCarregando] = useState(true);

  const [erro, setErro] = useState<string | null>(null);

  async function carregarDashboard(
    municipioCodigo?: string,
    filtros: Filtros = filtrosIniciais,
  ) {
    try {
      setCarregando(true);
      setErro(null);

      const anoSelecionado =
        filtros.ano !== "todos" ? Number(filtros.ano) : undefined;

      const codigoMunicipio =
        municipioCodigo && municipioCodigo !== "todos"
          ? municipioCodigo
          : undefined;

      const [dadosAnalise, dadosGraficoPizza, dadosGraficoColuna] =
        await Promise.all([
          buscarAnalise(codigoMunicipio, anoSelecionado, anoSelecionado),

          buscarGraficoPizza(codigoMunicipio, anoSelecionado, anoSelecionado),

          buscarGraficoColuna(codigoMunicipio, anoSelecionado, anoSelecionado),
        ]);

      setResumo(dadosAnalise);
      setGraficoPortes(dadosGraficoPizza);
      setGraficoValores(dadosGraficoColuna);

      setFiltrosAplicados(filtros);
    } catch (error) {
      console.error("Erro ao carregar dashboard:", error);

      setErro("Não foi possível carregar os dados do dashboard.");
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    carregarDashboard(undefined, filtrosIniciais);
  }, []);

  function aplicarFiltros() {
    carregarDashboard(municipio, {
      municipio,
      ano,
    });
  }

  function limparFiltros() {
    setMunicipio(filtrosIniciais.municipio);

    setAno(filtrosIniciais.ano);

    carregarDashboard(undefined, filtrosIniciais);
  }

  if (carregando && !resumo) {
    return (
      <div className="mx-auto w-full max-w-[1600px] p-6">
        <p className="text-sm text-muted-foreground">
          Carregando indicadores...
        </p>
      </div>
    );
  }

  if (erro && !resumo) {
    return (
      <div className="mx-auto w-full max-w-[1600px] p-6">
        <p className="text-sm text-destructive">{erro}</p>
      </div>
    );
  }

  if (!resumo) {
    return null;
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

      {erro && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3">
          <p className="text-sm text-destructive">{erro}</p>
        </div>
      )}

      {/* KPIs */}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          titulo="Total de empresas"
          valor={resumo.total_empresas.toLocaleString("pt-BR")}
          descricao="empresas analisadas"
          icon={Building2}
        />

        <MetricCard
          titulo="ME + EPP"
          valor={resumo.me_epp.toLocaleString("pt-BR")}
          descricao={`${resumo.percentual_me_epp.toFixed(1)}% das empresas`}
          icon={Store}
        />

        <MetricCard
          titulo="Valor das MPEs"
          valor={resumo.valor_me_epp.toLocaleString("pt-BR", {
            style: "currency",
            currency: "BRL",
          })}
          descricao="valor contratado por ME e EPP"
          icon={Landmark}
        />

        <MetricCard
          titulo="Participação das MPEs"
          valor={`${resumo.percentual_valor_me_epp.toFixed(1)}%`}
          descricao="participação no valor contratado"
          icon={Percent}
        />
      </div>

      {/* Gráficos */}
      <div className="grid gap-4 xl:grid-cols-2">
        <ChartValoresPorPorte
          grafico={graficoValores}
          carregando={carregando}
        />

        <ChartPortes grafico={graficoPortes} carregando={carregando} />
      </div>

      {carregando && (
        <div className="rounded-lg border bg-card p-3">
          <p className="text-sm text-muted-foreground">Atualizando dados...</p>
        </div>
      )}

      <p className="text-xs text-muted-foreground">
        Filtros aplicados:{" "}
        {filtrosAplicados.municipio === "todos"
          ? "Todos os municípios"
          : `Município ${filtrosAplicados.municipio}`}
        {" • "}
        {filtrosAplicados.ano === "todos"
          ? "Todos os anos"
          : `Ano ${filtrosAplicados.ano}`}
      </p>
    </div>
  );
}
