"use client";

import dynamic from "next/dynamic";
import { useTheme } from "next-themes";

import type { Data, Layout } from "plotly.js";

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import type { GraficoPlotly } from "@/features/analytics/services/graficos.service";

const Plot = dynamic(() => import("react-plotly.js"), {
  ssr: false,
});

type ChartPortesProps = {
  grafico: GraficoPlotly | null;
  carregando?: boolean;
};

export function ChartPortes({
  grafico,
  carregando = false,
}: ChartPortesProps) {
  const { resolvedTheme } = useTheme();

  const temaEscuro = resolvedTheme === "dark";

  const corTexto = temaEscuro ? "#e5e7eb" : "#334155";

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">
          Empresas vencedoras por porte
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

                  legend: {
                    ...(grafico.layout.legend ?? {}),

                    font: {
                      color: corTexto,
                      size: 12,
                    },
                  },

                  margin: {
                    l: 20,
                    r: 20,
                    t: 10,
                    b: 20,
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