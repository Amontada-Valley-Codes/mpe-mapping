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
import { hasNoPurchases } from "./no-purchases";
import type { SizeRecord } from "../public-contracts";
import { annualSchema, groupOrigin, originSchema } from "../gestor-contracts";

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
    if (await hasNoPurchases(filters)) return { ok: true, data: [] };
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
    if (await hasNoPurchases(filters)) return { ok: true, data: [] };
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

/** Anos com dados para o município (página pública, sem login). */
export async function getPublicYears(municipality: string): Promise<
  ApiResult<
    {
      ano: number;
      valor_total: number | null;
      quantidade_licitacoes?: number | null;
    }[]
  >
> {
  try {
    const query = municipality
      ? `?municipio_codigo=${encodeURIComponent(municipality)}`
      : "";
    return {
      ok: true,
      data: annualSchema.parse(await http("/dashboard/analise/anual" + query)),
    };
  } catch {
    return {
      ok: false,
      message: "Não foi possível carregar os anos disponíveis.",
    };
  }
}

/** Totais do ano (valor e licitações) para a página pública. */
export async function getPublicYearTotals(
  filters: PublicFilters,
): Promise<ApiResult<{ value: number; tenders: number | null } | null>> {
  try {
    const input = publicFiltersSchema.parse(filters);
    const rows = annualSchema.parse(
      await http("/dashboard/analise/anual?" + publicQuery(input)),
    );
    if (!rows.length) return { ok: true, data: null };
    return {
      ok: true,
      data: {
        value: rows.reduce((s, r) => s + (r.valor_total ?? 0), 0),
        tenders: rows.some((r) => r.quantidade_licitacoes != null)
          ? rows.reduce((s, r) => s + (r.quantidade_licitacoes ?? 0), 0)
          : null,
      },
    };
  } catch {
    return {
      ok: false,
      message: "Não foi possível carregar o valor total. Tente novamente.",
    };
  }
}

/**
 * Parte do valor paga a fornecedores do próprio município (0 a 100).
 * Usada na página inicial; precisa de um município escolhido.
 */
export async function getPublicLocalShare(
  filters: PublicFilters,
  name: string,
): Promise<ApiResult<number | null>> {
  try {
    const input = publicFiltersSchema.parse(filters);
    if (!input.municipality) return { ok: true, data: null };
    const rows = originSchema.parse(
      await http("/dashboard/analise/origem?" + publicQuery(input)),
    );
    if (!rows.length) return { ok: true, data: null };
    const local = groupOrigin(rows, name).find((g) => g.key === "local");
    return { ok: true, data: local ? local.share : 0 };
  } catch {
    return {
      ok: false,
      message: "Não foi possível carregar a origem dos fornecedores.",
    };
  }
}
