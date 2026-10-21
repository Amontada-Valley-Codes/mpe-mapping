"use server";
import { getMunicipalComparison } from "./comparison";
import {
  comparisonInputSchema,
  type ComparisonInput,
  type ComparisonSection,
} from "../comparison-contracts";
import { comparisonCsv } from "../comparison-csv";
export async function exportMunicipalComparison(
  section: ComparisonSection,
  input: ComparisonInput,
) {
  const result = await getMunicipalComparison(section, input);
  if (!result.ok) return result;
  if (result.data.some((r) => !r.ok))
    return {
      ok: false as const,
      message:
        "A comparação está incompleta. Aguarde a disponibilidade de todos os municípios para exportar.",
    };
  if (
    !result.data.some(
      (r) =>
        r.ok &&
        r.points.some((p) => Object.values(p.values).some((v) => v !== null)),
    )
  )
    return {
      ok: false as const,
      message: "Não há dados para exportar neste recorte.",
    };
  return {
    ok: true as const,
    csv: comparisonCsv(
      section,
      comparisonInputSchema.parse(input),
      result.data,
    ),
  };
}
