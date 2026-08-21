"use client";

import dynamic from "next/dynamic";
import { useTheme } from "next-themes";

import type { Data, Layout } from "plotly.js";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

import type { GraficoPlotly } from "@/services/graficos.service";

const Plot = dynamic(() => import("react-plotly.js"), {
  ssr: false,
});

type ChartValoresPorPorteProps = {
  grafico: GraficoPlotly | null;
  carregando?: boolean;
};

export function ChartValoresPorPorte({
  grafico,
  carregando = false,
}: ChartValoresPorPorteProps) {
  const { resolvedTheme } = useTheme();

  const temaEscuro = resolvedTheme === "dark";

  const corTexto = temaEscuro ? "#e5e7eb" : "#334155";

  const corGrid = temaEscuro
    ? "rgba(148, 163, 184, 0.18)"
    : "rgba(100, 116, 139, 0.18)";

  const corLinha = temaEscuro
    ? "rgba(148, 163, 184, 0.35)"
    : "rgba(100, 116, 139, 0.35)";

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Valor contratado por porte</CardTitle>
      </CardHeader>

      <CardContent>
        <div className="h-80 w-full">
          {carregando && !grafico ? (
            <div className="flex h-full items-center justify-center">
              <p className="text-sm text-muted-foreground">
                Carregando gráfico...
              </p>
            </div>
          ) : grafico ? (
            <Plot
              data={grafico.data as Data[]}
              layout={
                {
                  ...grafico.layout,

                  autosize: true,

                  paper_bgcolor: "transparent",
                  plot_bgcolor: "transparent",

                  font: {
                    color: corTexto,
                  },

                  xaxis: {
                    ...(grafico.layout.xaxis ?? {}),

                    tickfont: {
                      color: corTexto,
                      size: 12,
                    },

                    title: {
                      ...(grafico.layout.xaxis?.title ?? {}),
                      font: {
                        color: corTexto,
                        size: 14,
                      },
                    },

                    gridcolor: corGrid,
                    linecolor: corLinha,
                    zerolinecolor: corLinha,
                  },

                  yaxis: {
                    ...(grafico.layout.yaxis ?? {}),

                    tickfont: {
                      color: corTexto,
                      size: 12,
                    },

                    title: {
                      ...(grafico.layout.yaxis?.title ?? {}),
                      font: {
                        color: corTexto,
                        size: 14,
                      },
                    },

                    gridcolor: corGrid,
                    linecolor: corLinha,
                    zerolinecolor: corLinha,
                  },

                  margin: {
                    l: 70,
                    r: 20,
                    t: 10,
                    b: 60,
                  },

                  title: undefined,
                } as Partial<Layout>
              }
              config={{
                responsive: true,
                displayModeBar: false,
              }}
              useResizeHandler
              style={{
                width: "100%",
                height: "100%",
              }}
            />
          ) : (
            <div className="flex h-full items-center justify-center">
              <p className="text-sm text-muted-foreground">
                Nenhum dado encontrado.
              </p>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
