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
import { municipiosNovos } from "../dados-novos";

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
const withDataSchema = z.preprocess(
  municipiosNovos,
  z.object({
    data: z.array(
      z.object({
        codigo_municipio: z.union([z.string(), z.number()]),
        valor_total: z.coerce.number().nullable().optional(),
      }),
    ),
  }),
);
// Estes endpoints são públicos no backend; a área do Gestor continua protegida pelo layout.
export type MunicipalityOption = {
  codigo_municipio: string;
  nome_municipio: string;
  /** false = está na lista, mas a base ainda não tem compras dele. */
  com_dados?: boolean;
};

export async function getMunicipalities(): Promise<
  ApiResult<{ data: { elements: MunicipalityOption[] } }>
> {
  const list = await read("/dashboard/municipios", municipalitiesSchema);
  if (!list.ok) return list;
  // "T.C.M." vem na lista da fonte, mas é o tribunal, não um município.
  const elements: MunicipalityOption[] = list.data.data.elements.filter(
    (m) =>
      /\p{L}{3,}/u.test(m.nome_municipio) &&
      !/^T\.?C\.?M\.?$/i.test(m.nome_municipio.trim()),
  );
  // A lista tem todos os municípios, mas a base só tem compras de alguns.
  // Cada um vem marcado, para a tela avisar quais têm dados completos.
  const withData = await read("/dashboard/analise/municipio", withDataSchema);
  if (!withData.ok) return { ok: true, data: { data: { elements } } };
  const codes = new Set(
    withData.data.data
      .filter((r) => (r.valor_total ?? 0) > 0)
      .map((r) => String(r.codigo_municipio)),
  );
  return {
    ok: true,
    data: {
      data: {
        elements: elements.map((m) => ({
          ...m,
          com_dados: codes.has(m.codigo_municipio),
        })),
      },
    },
  };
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
