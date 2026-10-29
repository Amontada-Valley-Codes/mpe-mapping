"use server";
import type { z } from "zod";
import { getGestorAccess } from "@/features/billing/server/gestor-access";
import { http, isNotFound } from "@/shared/lib/http";
import { publicQuery, type PublicFilters } from "../public-contracts";
import {
  annualSchema,
  averageSchema,
  diagnosticsSchema,
  natureSchema,
  originSchema,
} from "../gestor-contracts";
import type { ApiResult } from "./live";
import { hasNoPurchases } from "./no-purchases";

async function read<S extends z.ZodTypeAny>(
  path: string,
  filters: PublicFilters,
  schema: S,
  failure: string,
): Promise<ApiResult<z.output<S>>> {
  if (!(await getGestorAccess()).premium)
    return {
      ok: false,
      message: "Análise disponível no plano Gestor Público.",
    };
  try {
    return {
      ok: true,
      data: schema.parse(
        await http(`/dashboard/${path}?${publicQuery(filters)}`),
      ),
    };
  } catch (error) {
    // Recorte sem despesa: vazio, não erro.
    if (
      isNotFound(error) ||
      (path.startsWith("graficos/") && (await hasNoPurchases(filters)))
    )
      // Os gráficos do Gestor viram listas; sem compras, a lista é vazia.
      return { ok: true, data: [] as unknown as z.output<S> };
    return { ok: false, message: failure };
  }
}

export async function getGestorOrigin(filters: PublicFilters) {
  return read(
    "analise/origem-municipio",
    filters,
    originSchema,
    "Não foi possível carregar a origem dos fornecedores. Tente novamente.",
  );
}

export async function getGestorNature(filters: PublicFilters) {
  return read(
    "analise/natureza",
    filters,
    natureSchema,
    "Não foi possível carregar a natureza das despesas. Tente novamente.",
  );
}

export async function getGestorDiagnostics(filters: PublicFilters) {
  return read(
    "analise/diagnostico",
    filters,
    diagnosticsSchema,
    "Não foi possível carregar a qualidade dos dados. Tente novamente.",
  );
}

export async function getGestorAnnual(filters: PublicFilters) {
  return read(
    "analise/anual",
    filters,
    annualSchema,
    "Não foi possível carregar os totais por ano. Tente novamente.",
  );
}

export async function getGestorAverage(filters: PublicFilters) {
  return read(
    "graficos/valor-medio-por-empresa",
    filters,
    averageSchema,
    "Não foi possível carregar o valor médio por empresa. Tente novamente.",
  );
}
