"use server";
import { getGestorAccess } from "@/features/billing/server/gestor-access";
import { http, HttpError } from "@/shared/lib/http";
import {
  dashboardQuery,
  municipalitiesSchema,
  monthlySchema,
  participationSchema,
  territorySchema,
  type LiveFilters,
} from "../contracts";
import { z } from "zod";

export type ApiResult<T> =
  { ok: true; data: T } | { ok: false; message: string };
async function read<T>(
  path: string,
  schema: z.ZodType<T>,
): Promise<ApiResult<T>> {
  try {
    return { ok: true, data: schema.parse(await http<unknown>(path)) };
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof z.ZodError
          ? "Os dados recebidos estão em um formato ainda não compatível."
          : error instanceof HttpError &&
              (error.status === 408 || error.status >= 500)
            ? "A fonte de dados está temporariamente indisponível. Tente novamente."
            : "Não foi possível consultar os dados. Tente novamente.",
    };
  }
}
// Estes endpoints são públicos no backend; a área do Gestor continua protegida pelo layout.
export async function getMunicipalities() {
  return read("/dashboard/municipios", municipalitiesSchema);
}
export async function getMonthly(filters: LiveFilters) {
  if (!(await getGestorAccess()).premium)
    return {
      ok: false as const,
      message: "Análise disponível no plano Gestor Público.",
    };
  return read(
    "/dashboard/analise/mensal?" + dashboardQuery(filters),
    monthlySchema,
  );
}
export async function getParticipation(filters: LiveFilters) {
  if (!(await getGestorAccess()).premium)
    return {
      ok: false as const,
      message: "Análise disponível no plano Gestor Público.",
    };
  return read(
    "/dashboard/analise/porte?" + dashboardQuery(filters),
    participationSchema,
  );
}
export async function getTerritory(filters: LiveFilters) {
  if (!(await getGestorAccess()).premium)
    return {
      ok: false as const,
      message: "Análise disponível no plano Gestor Público.",
    };
  return read(
    "/dashboard/analise/municipio?" + dashboardQuery(filters),
    territorySchema,
  );
}
