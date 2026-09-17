import { apiFetch } from "@/lib/api/client";
import type { Data, Layout } from "plotly.js";

export type GraficoPlotly = {
  data: Data[];
  layout: Partial<Layout>;
};

function montarQuery(
  municipioCodigo?: string,
  anoInicio?: number,
  anoFim?: number,
): string {
  const params = new URLSearchParams();

  if (municipioCodigo && municipioCodigo !== "todos") {
    params.set("municipio_codigo", municipioCodigo);
  }

  if (anoInicio !== undefined) {
    params.set("ano_inicio", String(anoInicio));
  }

  if (anoFim !== undefined) {
    params.set("ano_fim", String(anoFim));
  }

  const query = params.toString();

  return query ? `?${query}` : "";
}

export async function buscarGraficoPizza(
  municipioCodigo?: string,
  anoInicio?: number,
  anoFim?: number,
): Promise<GraficoPlotly> {
  const query = montarQuery(
    municipioCodigo,
    anoInicio,
    anoFim,
  );

  return apiFetch<GraficoPlotly>(
    `/mpe-mapping/graficos/pizza${query}`,
  );
}

export async function buscarGraficoColuna(
  municipioCodigo?: string,
  anoInicio?: number,
  anoFim?: number,
): Promise<GraficoPlotly> {
  const query = montarQuery(
    municipioCodigo,
    anoInicio,
    anoFim,
  );

  return apiFetch<GraficoPlotly>(
    `/mpe-mapping/graficos/coluna${query}`,
  );
}