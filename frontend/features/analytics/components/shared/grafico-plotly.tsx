"use client";

import dynamic from "next/dynamic";
import type { PlotParams } from "react-plotly.js";

import { Skeleton } from "@/components/ui/skeleton";
import type { FiguraPlotly } from "@/features/analytics/types/indicadores";

// Plotly é uma dependência pesada; carregado sob demanda apenas quando um
// gráfico é efetivamente renderizado, e nunca no lado do servidor.
const Plot = dynamic(() => import("react-plotly.js"), {
  ssr: false,
  loading: () => <Skeleton className="h-80 w-full rounded-xl" />,
}) as React.ComponentType<PlotParams>;

type GraficoPlotlyProps = {
  figura: FiguraPlotly;
  altura?: number;
};

/**
 * Renderiza uma figura Plotly recebida pronta do backend
 * (`/mpe-mapping/graficos/coluna` e `/graficos/pizza`), aplicando apenas a
 * tipografia (Poppins) e o comportamento responsivo padrão do Atlas — sem
 * reinterpretar os dados ou a série retornada pela API.
 */
export function GraficoPlotly({ figura, altura = 340 }: GraficoPlotlyProps) {
  const layout = {
    ...figura.layout,
    font: {
      family: "var(--font-poppins), Poppins, sans-serif",
      size: 12,
      ...(figura.layout.font as Record<string, unknown> | undefined),
    },
    margin: { t: 48, r: 16, b: 48, l: 56, ...(figura.layout.margin as object) },
    paper_bgcolor: "transparent",
    plot_bgcolor: "transparent",
    autosize: true,
    height: altura,
  };

  return (
    <Plot
      data={figura.data as PlotParams["data"]}
      layout={layout}
      config={{
        displayModeBar: false,
        responsive: true,
        locale: "pt-BR",
      }}
      style={{ width: "100%", height: `${altura}px` }}
      useResizeHandler
    />
  );
}
