"use client";

import dynamic from "next/dynamic";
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
                    color: "currentColor",
                  },

                  margin: {
                    l: 60,
                    r: 20,
                    t: 10,
                    b: 50,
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
