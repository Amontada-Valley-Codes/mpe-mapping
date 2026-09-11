"use client";

import {
  Building2,
  Landmark,
  Percent,
  Store,
} from "lucide-react";
import { useEffect, useState } from "react";

import { ChartPortes } from "@/features/analytics/components/dashboard/chart-portes";
import { ChartValoresPorPorte } from "@/features/analytics/components/dashboard/chart-valores-por-porte";
import { DashboardFilters } from "@/features/analytics/components/dashboard/dashboard-filters";
import { MetricCard } from "@/components/shared/metric-card";
import { buscarAnalise } from "@/features/analytics/services/analise.service";
import {
  buscarGraficoColuna,
  buscarGraficoPizza,
  type GraficoPlotly,
} from "@/features/analytics/services/graficos.service";
import type { ResumoEmpresas } from "@/features/analytics/types/resumo-empresas";

type Filtros = {
  municipio: string;
  ano: string;
};

type DadosDashboard = {
  resumo: ResumoEmpresas;
  graficoPortes: GraficoPlotly;
  graficoValores: GraficoPlotly;
};

const filtrosIniciais: Filtros = {
  municipio: "todos",
  ano: "todos",
};

async function buscarDadosDashboard(
  filtros: Filtros,
  municipioCodigo?: string,
): Promise<DadosDashboard> {
  const anoSelecionado =
    filtros.ano !== "todos" ? Number(filtros.ano) : undefined;

  const codigoMunicipio =
    municipioCodigo && municipioCodigo !== "todos"
      ? municipioCodigo
      : undefined;

  const [resumo, graficoPortes, graficoValores] =
    await Promise.all([
      buscarAnalise(
        codigoMunicipio,
        anoSelecionado,
        anoSelecionado,
      ),
      buscarGraficoPizza(
        codigoMunicipio,
        anoSelecionado,
        anoSelecionado,
      ),
      buscarGraficoColuna(
        codigoMunicipio,
        anoSelecionado,
        anoSelecionado,
      ),
    ]);

  return {
    resumo,
    graficoPortes,
    graficoValores,
  };
}

export function DashboardContent() {
  const [municipio, setMunicipio] = useState(
    filtrosIniciais.municipio,
  );
  const [ano, setAno] = useState(filtrosIniciais.ano);
  const [filtrosAplicados, setFiltrosAplicados] =
    useState<Filtros>(filtrosIniciais);
  const [resumo, setResumo] =
    useState<ResumoEmpresas | null>(null);
  const [graficoPortes, setGraficoPortes] =
    useState<GraficoPlotly | null>(null);
  const [graficoValores, setGraficoValores] =
    useState<GraficoPlotly | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  async function carregarDashboard(
    filtros: Filtros,
    municipioCodigo?: string,
  ) {
    setCarregando(true);
    setErro(null);

    try {
      const dados = await buscarDadosDashboard(
        filtros,
        municipioCodigo,
      );

      setResumo(dados.resumo);
      setGraficoPortes(dados.graficoPortes);
      setGraficoValores(dados.graficoValores);
      setFiltrosAplicados(filtros);
    } catch (error) {
      console.error("Erro ao carregar dashboard:", error);

      setErro(
        "Não foi possível carregar os dados do dashboard.",
      );
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    let active = true;

    buscarDadosDashboard(filtrosIniciais)
      .then((dados) => {
        if (!active) {
          return;
        }

        setResumo(dados.resumo);
        setGraficoPortes(dados.graficoPortes);
        setGraficoValores(dados.graficoValores);
        setFiltrosAplicados(filtrosIniciais);
        setErro(null);
      })
      .catch((error: unknown) => {
        if (!active) {
          return;
        }

        console.error("Erro ao carregar dashboard:", error);

        setErro(
          "Não foi possível carregar os dados do dashboard.",
        );
      })
      .finally(() => {
        if (active) {
          setCarregando(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  function aplicarFiltros() {
    void carregarDashboard(
      {
        municipio,
        ano,
      },
      municipio,
    );
  }

  function limparFiltros() {
    setMunicipio(filtrosIniciais.municipio);
    setAno(filtrosIniciais.ano);

    void carregarDashboard(filtrosIniciais);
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
        <h1 className="text-2xl font-bold tracking-tight">
          Visão geral
        </h1>

        <p className="mt-1 text-sm text-muted-foreground">
          Acompanhe os principais indicadores das Micro e Pequenas
          Empresas.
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

      {erro ? (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3">
          <p className="text-sm text-destructive">{erro}</p>
        </div>
      ) : null}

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

      <div className="grid gap-4 xl:grid-cols-2">
        <ChartValoresPorPorte
          grafico={graficoValores}
          carregando={carregando}
        />

        <ChartPortes
          grafico={graficoPortes}
          carregando={carregando}
        />
      </div>

      {carregando ? (
        <div className="rounded-lg border bg-card p-3">
          <p className="text-sm text-muted-foreground">
            Atualizando dados...
          </p>
        </div>
      ) : null}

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