const API_URL = "https://mpe-mapping.onrender.com";

export type GraficoPlotly = {
  data: Record<string, unknown>[];
  layout: Record<string, unknown>;
};

export async function buscarGraficoPizza(
  municipioCodigo?: string,
  anoInicio?: number,
  anoFim?: number,
): Promise<GraficoPlotly> {
  const params = new URLSearchParams();

  if (municipioCodigo && municipioCodigo !== "todos") {
    params.set("municipio_codigo", municipioCodigo);
  }

  if (anoInicio) {
    params.set("ano_inicio", String(anoInicio));
  }

  if (anoFim) {
    params.set("ano_fim", String(anoFim));
  }

  const query = params.toString();

  const url = query
    ? `${API_URL}/graficos_pizza?${query}`
    : `${API_URL}/graficos_pizza`;

  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`Erro ao buscar gráfico de pizza: ${response.status}`);
  }

  return response.json();
}

export async function buscarGraficoColuna(
  municipioCodigo?: string,
  anoInicio?: number,
  anoFim?: number,
): Promise<GraficoPlotly> {
  const params = new URLSearchParams();

  if (municipioCodigo && municipioCodigo !== "todos") {
    params.set("municipio_codigo", municipioCodigo);
  }

  if (anoInicio) {
    params.set("ano_inicio", String(anoInicio));
  }

  if (anoFim) {
    params.set("ano_fim", String(anoFim));
  }

  const query = params.toString();

  const url = query
    ? `${API_URL}/graficos_coluna?${query}`
    : `${API_URL}/graficos_coluna`;

  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`Erro ao buscar gráfico de coluna: ${response.status}`);
  }

  return response.json();
}
