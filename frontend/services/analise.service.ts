import type { ResumoEmpresas } from "@/types/resumo-empresas";

const API_URL = "https://mpe-mapping.onrender.com";

export async function buscarAnalise(
  municipioCodigo?: string,
): Promise<ResumoEmpresas> {
  const params = new URLSearchParams();

  if (municipioCodigo && municipioCodigo !== "todos") {
    params.set("municipio_codigo", municipioCodigo);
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