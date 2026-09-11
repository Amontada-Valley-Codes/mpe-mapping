"use client";

import dynamic from "next/dynamic";
import { useTheme } from "next-themes";

import type { Data, Layout } from "plotly.js";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

import type { GraficoPlotly } from "@/features/analytics/services/graficos.service";

const Plot = dynamic(() => import("react-plotly.js"), {
  ssr: false,
});

type ChartValoresPorPorteProps = {
  grafico: GraficoPlotly | null;
  carregando?: boolean;
};

function obterTextoTitulo(titulo: unknown): string | undefined {
  if (typeof titulo === "string") {
    return titulo;
  }

  if (
    titulo &&
    typeof titulo === "object" &&
    "text" in titulo &&
    typeof (titulo as { text?: unknown }).text === "string"
  ) {
    return (titulo as { text: string }).text;
  }

  return undefined;
}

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

  const tituloEixoX = obterTextoTitulo(grafico?.layout?.xaxis?.title);
  const tituloEixoY = obterTextoTitulo(grafico?.layout?.yaxis?.title);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">
          Valor contratado por porte
        </CardTitle>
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

                    title: tituloEixoX
                      ? {
                          text: tituloEixoX,
                          font: {
                            color: corTexto,
                            size: 14,
                          },
                        }
                      : undefined,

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

                    title: tituloEixoY
                      ? {
                          text: tituloEixoY,
                          font: {
                            color: corTexto,
                            size: 14,
                          },
                        }
                      : undefined,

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