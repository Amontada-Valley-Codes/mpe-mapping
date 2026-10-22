import { http } from "@/shared/lib/http";
import { annualSchema } from "../gestor-contracts";
import { publicQuery, type PublicFilters } from "../public-contracts";

/**
 * A API de gráficos responde com erro quando o recorte não tem compras, em vez
 * de mandar uma lista vazia. Quando um gráfico falha, conferimos o total anual:
 * se de fato não há compras, devolvemos "vazio" e o bloco avisa sozinho, sem
 * derrubar o resto da página. Se houver compras, o erro era de verdade.
 */
export async function hasNoPurchases(filters: PublicFilters) {
  try {
    const rows = annualSchema.parse(
      await http("/dashboard/analise/anual?" + publicQuery(filters)),
    );
    return !rows.some(
      (r) =>
        (r.valor_total ?? 0) > 0 &&
        (filters.startYear === undefined || r.ano >= filters.startYear) &&
        (filters.endYear === undefined || r.ano <= filters.endYear),
    );
  } catch {
    return false;
  }
}
