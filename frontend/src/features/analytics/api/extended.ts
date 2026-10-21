"use server";
import { getGestorAccess } from "@/features/billing/server/gestor-access";
import { http } from "@/shared/lib/http";
import { resources, type ResourceId } from "../premium-catalog";
import { publicQuery, type PublicFilters } from "../public-contracts";
import {
  analysisSchema,
  extendedChartSchema,
  type ResourceData,
} from "../extended-contracts";
import type { ApiResult } from "./live";
export async function getPremiumResource(
  id: ResourceId,
  filters: PublicFilters,
): Promise<ApiResult<ResourceData>> {
  if (!(await getGestorAccess()).premium)
    return {
      ok: false,
      message: "Recurso disponível no plano Gestor Público.",
    };
  if (!Object.hasOwn(resources, id))
    return { ok: false, message: "Análise não disponível." };
  try {
    const resource = resources[id];
    const response = await http(
      "/dashboard/" + resource.path + "?" + publicQuery(filters),
    );
    return {
      ok: true,
      data:
        resource.kind === "analysis"
          ? { kind: "analysis", value: analysisSchema.parse(response) }
          : { kind: "chart", value: extendedChartSchema.parse(response) },
    };
  } catch {
    return {
      ok: false,
      message:
        "A fonte não respondeu ou retornou um formato incompatível. Tente novamente em instantes.",
    };
  }
}
