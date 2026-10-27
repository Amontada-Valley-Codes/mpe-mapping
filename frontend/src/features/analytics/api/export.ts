"use server";
import { getGestorAccess } from "@/features/billing/server/gestor-access";
import { getPublicSizeValues, getPublicSizeCompanies } from "./public";
import { publicFiltersSchema, type PublicFilters } from "../public-contracts";
import { getPremiumMonthly, getPremiumTerritory } from "./premium";
import { analyticsCsv } from "../export-csv";
export async function exportPublicAnalytics(
  filters: PublicFilters,
  complete = false,
): Promise<
  | { ok: true; csv: string }
  | { ok: false; premiumRequired?: boolean; message: string }
> {
  if (!(await getGestorAccess()).premium)
    return {
      ok: false,
      premiumRequired: true,
      message: "Exportação disponível no plano Gestor Público",
    };
  const parsed = publicFiltersSchema.safeParse(filters);
  if (!parsed.success)
    return { ok: false, message: "Revise o município e o período." };
  const [values, companies] = await Promise.all([
    getPublicSizeValues(parsed.data),
    getPublicSizeCompanies(parsed.data),
  ]);
  if (!values.ok || !companies.ok)
    return {
      ok: false,
      message: "Não foi possível gerar o arquivo. Tente novamente.",
    };
  if (!values.data.length && !companies.data.length)
    return { ok: false, message: "Não há dados para exportar neste recorte." };
  if (complete) {
    const [monthly, territory] = await Promise.all([
      getPremiumMonthly(parsed.data),
      getPremiumTerritory(parsed.data),
    ]);
    if (!monthly.ok || !territory.ok)
      return {
        ok: false,
        message: "Não foi possível gerar a análise completa. Tente novamente.",
      };
    return {
      ok: true,
      csv: analyticsCsv(parsed.data, values.data, companies.data, {
        monthly: monthly.data,
        territory: territory.data,
      }),
    };
  }
  return {
    ok: true,
    csv: analyticsCsv(parsed.data, values.data, companies.data),
  };
}
