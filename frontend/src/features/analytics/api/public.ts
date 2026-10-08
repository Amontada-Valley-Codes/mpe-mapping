"use server";
import { selectAnnualExpense } from "../expense-contracts";
import { http } from "@/shared/lib/http";
import {
  publicFiltersSchema,
  companyChartSchema,
  valueChartSchema,
  publicQuery,
  type PublicFilters,
} from "../public-contracts";
import type { ApiResult } from "./live";
import type { SizeRecord } from "../public-contracts";

export async function getPublicSizeValues(
  filters: PublicFilters,
): Promise<ApiResult<SizeRecord[]>> {
  try {
    return {
      ok: true,
      data: valueChartSchema.parse(
        await http(
          "/dashboard/graficos/valor-por-porte?" + publicQuery(filters),
        ),
      ),
    };
  } catch {
    return {
      ok: false,
      message:
        "Não foi possível carregar os valores por porte. Tente novamente.",
    };
  }
}
export async function getPublicSizeCompanies(
  filters: PublicFilters,
): Promise<ApiResult<SizeRecord[]>> {
  try {
    return {
      ok: true,
      data: companyChartSchema.parse(
        await http(
          "/dashboard/graficos/empresas-por-porte?" + publicQuery(filters),
        ),
      ),
    };
  } catch {
    return {
      ok: false,
      message:
        "Não foi possível carregar as empresas por porte. Tente novamente.",
    };
  }
}

export async function getPublicAnnualExpense(
  filters: PublicFilters,
): Promise<ApiResult<number | null>> {
  try {
    const input = publicFiltersSchema.parse(filters);
    if (input.startYear === undefined || input.startYear !== input.endYear)
      return { ok: true, data: null };
    return {
      ok: true,
      data: selectAnnualExpense(
        await http("/dashboard/analise/anual?" + publicQuery(input)),
        input.startYear,
      ),
    };
  } catch {
    return {
      ok: false,
      message:
        "Não foi possível carregar o valor empenhado anual. Tente novamente.",
    };
  }
}
