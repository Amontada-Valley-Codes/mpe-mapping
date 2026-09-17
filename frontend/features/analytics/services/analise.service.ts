import { apiFetch } from "@/lib/api/client";
import type { ResumoEmpresas } from "@/features/analytics/types/resumo-empresas";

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

  const path = query
    ? `/mpe-mapping/analise?${query}`
    : "/mpe-mapping/analise";

  return apiFetch<ResumoEmpresas>(path);
}