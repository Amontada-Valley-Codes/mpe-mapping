import type { ResumoEmpresas } from "@/features/analytics/types/resumo-empresas";

const API_URL = "https://mpe-mapping.onrender.com";

export async function buscarAnalise(
  municipioCodigo?: string,
  anoInicio?: number,
  anoFim?: number,
): Promise<ResumoEmpresas> {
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

  const url = query
    ? `${API_URL}/analise?${query}`
    : `${API_URL}/analise`;

  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`Erro ao buscar análise: ${response.status}`);
  }

  return response.json();
}