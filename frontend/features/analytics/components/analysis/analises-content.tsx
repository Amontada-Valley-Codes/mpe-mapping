"use client";

import {
  Building2,
  ChartNoAxesCombined,
  Percent,
  Store,
} from "lucide-react";
import { useEffect, useState } from "react";

import { MetricCard } from "@/components/shared/metric-card";

import { AnalisesFilters } from "@/features/analytics/components/analysis/analises-filters";
import { ChartPortes } from "@/features/analytics/components/dashboard/chart-portes";
import { ChartValoresPorPorte } from "@/features/analytics/components/dashboard/chart-valores-por-porte";

import { buscarAnalise } from "@/features/analytics/services/analise.service";
import {
  buscarGraficoColuna,
  buscarGraficoPizza,
  type GraficoPlotly,
} from "@/features/analytics/services/graficos.service";

import type { ResumoEmpresas } from "@/features/analytics/types/resumo-empresas";

type Filtros = {
  municipio: string;
  anoInicio: string;
  anoFim: string;
};

type DadosAnalises = {
  resumo: ResumoEmpresas;
  graficoPortes: GraficoPlotly;
  graficoValores: GraficoPlotly;
};

const filtrosIniciais: Filtros = {
  municipio: "todos",
  anoInicio: "todos",
  anoFim: "todos",
};

async function buscarDadosAnalises(
  filtros: Filtros,
): Promise<DadosAnalises> {
  const anoInicio =
    filtros.anoInicio !== "todos"
      ? Number(filtros.anoInicio)
      : undefined;

  const anoFim =
    filtros.anoFim !== "todos"
      ? Number(filtros.anoFim)
      : undefined;

  const municipioCodigo =
    filtros.municipio !== "todos"
      ? filtros.municipio
      : undefined;

  console.log("========================================");
  console.log("FILTROS ENVIADOS PARA API");
  console.log({
    municipio: filtros.municipio,
    municipioCodigo,
    anoInicio,
    anoFim,
  });
  console.log("========================================");

  const [resumo, graficoPortes, graficoValores] =
    await Promise.all([
      buscarAnalise(
        municipioCodigo,
        anoInicio,
        anoFim,
      ),

      buscarGraficoPizza(
        municipioCodigo,
        anoInicio,
        anoFim,
      ),

      buscarGraficoColuna(
        municipioCodigo,
        anoInicio,
        anoFim,
      ),
    ]);

  console.log("========================================");
  console.log("RESPOSTA DA API / ANALISE");
  console.log(resumo);
  console.log("========================================");

  return {
    resumo,
    graficoPortes,
    graficoValores,
  };
}

export function AnalisesContent() {
  const [municipio, setMunicipio] = useState(
    filtrosIniciais.municipio,
  );

  const [anoInicio, setAnoInicio] = useState(
    filtrosIniciais.anoInicio,
  );

  const [anoFim, setAnoFim] = useState(
    filtrosIniciais.anoFim,
  );

  const [filtrosAplicados, setFiltrosAplicados] =
    useState<Filtros>(filtrosIniciais);

  const [resumo, setResumo] =
    useState<ResumoEmpresas | null>(null);

  const [graficoPortes, setGraficoPortes] =
    useState<GraficoPlotly | null>(null);

  const [graficoValores, setGraficoValores] =
    useState<GraficoPlotly | null>(null);

  const [carregando, setCarregando] =
    useState(true);

  const [erro, setErro] =
    useState<string | null>(null);

  async function carregarAnalises(
    filtros: Filtros,
  ) {
    setCarregando(true);
    setErro(null);

    try {
      console.log("========================================");
      console.log("APLICANDO FILTROS");
      console.log(filtros);
      console.log("========================================");

      const dados =
        await buscarDadosAnalises(filtros);

      setResumo(dados.resumo);
      setGraficoPortes(dados.graficoPortes);
      setGraficoValores(dados.graficoValores);
      setFiltrosAplicados(filtros);
    } catch (error) {
      console.error(
        "Erro ao carregar análises:",
        error,
      );

      setErro(
        "Não foi possível carregar os dados das análises.",
      );
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    let ativo = true;

    buscarDadosAnalises(filtrosIniciais)
      .then((dados) => {
        if (!ativo) {
          return;
        }

        setResumo(dados.resumo);
        setGraficoPortes(dados.graficoPortes);
        setGraficoValores(dados.graficoValores);
        setFiltrosAplicados(filtrosIniciais);
        setErro(null);
      })
      .catch((error: unknown) => {
        if (!ativo) {
          return;
        }

        console.error(
          "Erro ao carregar análises:",
          error,
        );

        setErro(
          "Não foi possível carregar os dados das análises.",
        );
      })
      .finally(() => {
        if (ativo) {
          setCarregando(false);
        }
      });

    return () => {
      ativo = false;
    };
  }, []);

  function aplicarFiltros() {
    console.log("========================================");
    console.log("FILTRO ANTES DE APLICAR");
    console.log({
      municipio,
      anoInicio,
      anoFim,
    });
    console.log("========================================");

    void carregarAnalises({
      municipio,
      anoInicio,
      anoFim,
    });
  }

  function limparFiltros() {
    setMunicipio(filtrosIniciais.municipio);
    setAnoInicio(filtrosIniciais.anoInicio);
    setAnoFim(filtrosIniciais.anoFim);

    void carregarAnalises(filtrosIniciais);
  }

  if (carregando && !resumo) {
    return (
      <div className="flex flex-col gap-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Análises
          </h1>

          <p className="mt-1 text-sm text-muted-foreground">
            Explore indicadores e comparações das
            Micro e Pequenas Empresas.
          </p>
        </div>

        <p className="text-sm text-muted-foreground">
          Carregando indicadores...
        </p>
      </div>
    );
  }

  if (erro && !resumo) {
    return (
      <div className="flex flex-col gap-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Análises
          </h1>

          <p className="mt-1 text-sm text-muted-foreground">
            Explore indicadores e comparações das
            Micro e Pequenas Empresas.
          </p>
        </div>

        <p className="text-sm text-destructive">
          {erro}
        </p>
      </div>
    );
  }

  if (!resumo) {
    return null;
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          Análises
        </h1>

        <p className="mt-1 text-sm text-muted-foreground">
          Explore indicadores e comparações das
          Micro e Pequenas Empresas.
        </p>
      </div>

      <AnalisesFilters
        municipio={municipio}
        anoInicio={anoInicio}
        anoFim={anoFim}
        onMunicipioChange={setMunicipio}
        onAnoInicioChange={setAnoInicio}
        onAnoFimChange={setAnoFim}
        onAplicar={aplicarFiltros}
        onLimpar={limparFiltros}
      />

      {erro ? (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3">
          <p className="text-sm text-destructive">
            {erro}
          </p>
        </div>
      ) : null}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          titulo="Empresas analisadas"
          valor={resumo.total_empresas.toLocaleString(
            "pt-BR",
          )}
          descricao="empresas encontradas"
          icon={Building2}
        />

        <MetricCard
          titulo="ME + EPP"
          valor={resumo.me_epp.toLocaleString(
            "pt-BR",
          )}
          descricao={`${resumo.percentual_me_epp.toFixed(1)}% das empresas`}
          icon={Store}
        />

        <MetricCard
          titulo="Valor das MPEs"
          valor={resumo.valor_me_epp.toLocaleString(
            "pt-BR",
            {
              style: "currency",
              currency: "BRL",
            },
          )}
          descricao="valor contratado por ME e EPP"
          icon={ChartNoAxesCombined}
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
        {filtrosAplicados.anoInicio === "todos"
          ? "Ano inicial: todos"
          : `Ano inicial: ${filtrosAplicados.anoInicio}`}
        {" • "}
        {filtrosAplicados.anoFim === "todos"
          ? "Ano final: todos"
          : `Ano final: ${filtrosAplicados.anoFim}`}
      </p>
    </div>
  );
}