"use server";
import { getGestorAccess } from "@/features/billing/server/gestor-access";
import { http, isNotFound } from "@/shared/lib/http";
import {
  monthlySchema,
  territorySchema,
  type MonthlyRecord,
  type TerritoryRecord,
} from "../contracts";
import { publicQuery, type PublicFilters } from "../public-contracts";
import type { ApiResult } from "./live";
export async function getPremiumMonthly(
  filters: PublicFilters,
): Promise<ApiResult<MonthlyRecord[]>> {
  if (!(await getGestorAccess()).premium)
    return {
      ok: false,
      message: "Análise disponível no plano Gestor Público.",
    };
  try {
    return {
      ok: true,
      data: monthlySchema.parse(
        await http("/dashboard/analise/mensal?" + publicQuery(filters)),
      ).data,
    };
  } catch (error) {
    if (isNotFound(error)) return { ok: true, data: [] };
    return {
      ok: false,
      message: "Não foi possível carregar a evolução mensal. Tente novamente.",
    };
  }
}
export async function getPremiumTerritory(
  filters: PublicFilters,
): Promise<ApiResult<TerritoryRecord[]>> {
  if (!(await getGestorAccess()).premium)
    return {
      ok: false,
      message: "Análise disponível no plano Gestor Público.",
    };
  try {
    return {
      ok: true,
      data: territorySchema.parse(
        await http("/dashboard/analise/municipio?" + publicQuery(filters)),
      ).data,
    };
  } catch (error) {
    if (isNotFound(error)) return { ok: true, data: [] };
    return {
      ok: false,
      message:
        "Não foi possível carregar a distribuição territorial. Tente novamente.",
    };
  }
}
