"use server";
import { getGestorAccess } from "@/features/billing/server/gestor-access";
import {
  sections,
  sectionResources,
  type AnalyticsSection,
} from "../premium-catalog";
import { publicFiltersSchema, type PublicFilters } from "../public-contracts";
import { getPremiumResource } from "./extended";
import { getPremiumMonthly, getPremiumTerritory } from "./premium";
import { getPublicSizeValues, getPublicSizeCompanies } from "./public";
import { sectionCsv } from "../section-csv";
import type { ResourceData, DataValue } from "../extended-contracts";
import type { ResourceId } from "../premium-catalog";
export async function exportPremiumSection(
  section: AnalyticsSection,
  filters: PublicFilters,
) {
  if (!(await getGestorAccess()).premium)
    return {
      ok: false as const,
      premiumRequired: true,
      message: "Exportação disponível no plano Gestor Público",
    };
  if (
    !Object.hasOwn(sections, section) ||
    !publicFiltersSchema.safeParse(filters).success
  )
    return { ok: false as const, message: "Revise os filtros da exportação." };
  const blocks: { id: ResourceId; data: ResourceData }[] = [];
  const extra: { title: string; value: DataValue }[] = [];
  // Bounded concurrency: avoid sending all chart requests to the source at once.
  const ids = sectionResources(section);
  for (let i = 0; i < ids.length; i += 2) {
    const batch = await Promise.all(
      ids.slice(i, i + 2).map(async (id) => ({
        id,
        result: await getPremiumResource(id, filters),
      })),
    );
    for (const { id, result } of batch) {
      if (!result.ok)
        return {
          ok: false as const,
          message:
            "Não foi possível exportar " +
            sections[section].title +
            ". Um dos blocos está indisponível. Tente novamente.",
        };
      blocks.push({ id, data: result.data });
    }
  }
  const results =
    section === "evolution"
      ? [{ title: "Evolução mensal", result: await getPremiumMonthly(filters) }]
      : section === "territory"
        ? [
            {
              title: "Distribuição territorial",
              result: await getPremiumTerritory(filters),
            },
          ]
        : section === "overview"
          ? [
              {
                title: "Valor por porte",
                result: await getPublicSizeValues(filters),
              },
              {
                title: "Empresas por porte",
                result: await getPublicSizeCompanies(filters),
              },
            ]
          : [];
  for (const { title, result } of results) {
    if (!result.ok)
      return {
        ok: false as const,
        message: "Não foi possível gerar a exportação completa desta seção.",
      };
    extra.push({ title, value: result.data });
  }
  const hasData =
    blocks.some(({ data }) =>
      data.kind === "chart"
        ? data.value.series.some((series) => series.points.length > 0)
        : data.value !== null &&
          typeof data.value === "object" &&
          Object.keys(data.value).length > 0,
    ) ||
    extra.some(
      (item) =>
        item.value !== null &&
        typeof item.value === "object" &&
        Object.keys(item.value).length > 0,
    );
  if (!hasData)
    return {
      ok: false as const,
      message: "Não há dados para exportar neste recorte.",
    };
  return {
    ok: true as const,
    csv: sectionCsv(section, filters, blocks, extra),
  };
}
