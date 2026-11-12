"use client";
import { useQueries, useQuery } from "@tanstack/react-query";
import type { ApiResult } from "../api/live";
import type { Loaders } from "../api/loaders";
import type { PublicFilters } from "../public-contracts";

const options = {
  staleTime: 120_000,
  retry: false,
  refetchOnWindowFocus: false,
} as const;

/** Lê a análise por GET /api/gestor/[tipo]: em paralelo, ao contrário das server actions, que saem em fila. */
async function carregar<K extends keyof Loaders>(
  kind: K,
  filters: PublicFilters,
): Promise<Data<K>> {
  const q = new URLSearchParams();
  if (filters.municipality) q.set("municipio", filters.municipality);
  if (filters.startYear !== undefined) q.set("de", String(filters.startYear));
  if (filters.endYear !== undefined) q.set("ate", String(filters.endYear));
  const res = await fetch(`/api/gestor/${kind}?${q}`);
  const body = (await res.json().catch(() => null)) as ApiResult<Data<K>> | null;
  if (!body) throw new Error("Não foi possível carregar os dados. Tente novamente.");
  if (!body.ok) throw new Error(body.message);
  return body.data;
}
type Data<K extends keyof Loaders> =
  Awaited<ReturnType<Loaders[K]>> extends ApiResult<infer T> ? T : never;

/** Uma análise do Gestor para os filtros dados. */
export function useGestorQuery<K extends keyof Loaders>(
  kind: K,
  filters: PublicFilters,
  enabled = true,
) {
  return useQuery<Data<K>, Error>({
    ...options,
    enabled,
    queryKey:
      kind === "values" || kind === "companies"
        ? ["atlas-public", kind, filters]
        : kind === "monthly"
          ? ["atlas-premium", "monthly", filters]
          : ["atlas-gestor", kind, filters],
    queryFn: () => carregar(kind, filters),
  });
}

/** Valor por porte de cada ano, um pedido por ano. */
export function useValuesByYear(
  municipality: string,
  years: number[],
  enabled = true,
) {
  return useQueries({
    queries: years.map((year) => {
      const filters = { municipality, startYear: year, endYear: year };
      return {
        ...options,
        enabled,
        queryKey: ["atlas-public", "values", filters],
        queryFn: () => carregar("values", filters),
      };
    }),
  });
}

/** Anos com dados para o município (sem filtro de ano). */
export function useAvailableYears(municipality: string) {
  return useGestorQuery("annual", { municipality });
}

/** A mesma análise para vários municípios, no mesmo período. */
export function useGestorQueriesFor<K extends keyof Loaders>(
  kind: K,
  codes: string[],
  period: PublicFilters,
) {
  return useQueries({
    queries: codes.map((municipality) => {
      const filters = { ...period, municipality };
      return {
        ...options,
        queryKey:
          kind === "values" || kind === "companies"
            ? ["atlas-public", kind, filters]
            : ["atlas-gestor", kind, filters],
        queryFn: () => carregar(kind, filters),
      };
    }),
  });
}
