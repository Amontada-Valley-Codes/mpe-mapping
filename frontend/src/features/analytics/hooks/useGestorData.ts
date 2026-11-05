"use client";
import { useQueries, useQuery } from "@tanstack/react-query";
import type { ApiResult } from "../api/live";
import { getPublicSizeCompanies, getPublicSizeValues } from "../api/public";
import { getPremiumMonthly } from "../api/premium";
import {
  getGestorAnnual,
  getGestorAverage,
  getGestorDiagnostics,
  getGestorFornecedores,
  getGestorKpis,
  getGestorMunicipios,
  getGestorMunicipiosPorteConhecido,
  getGestorNature,
  getGestorOrgaos,
  getGestorOrigin,
  getGestorOriginKinds,
  getGestorPrazo,
  getGestorAlertas,
  getGestorConcentracao,
  getGestorEstornos,
  getGestorExecucao,
  getGestorFaixas,
  getGestorFuncao,
  getGestorNovos,
  getGestorPerfilMpe,
  getGestorSazonalidade,
  getGestorSetor,
} from "../api/gestor";
import type { PublicFilters } from "../public-contracts";

async function unwrap<T>(result: Promise<ApiResult<T>>) {
  const value = await result;
  if (!value.ok) throw new Error(value.message);
  return value.data;
}

const options = {
  staleTime: 120_000,
  retry: false,
  refetchOnWindowFocus: false,
} as const;

const loaders = {
  values: getPublicSizeValues,
  companies: getPublicSizeCompanies,
  average: getGestorAverage,
  annual: getGestorAnnual,
  monthly: getPremiumMonthly,
  origin: getGestorOrigin,
  originKinds: getGestorOriginKinds,
  municipios: getGestorMunicipios,
  municipiosPorteConhecido: getGestorMunicipiosPorteConhecido,
  nature: getGestorNature,
  diagnostics: getGestorDiagnostics,
  kpis: getGestorKpis,
  orgaos: getGestorOrgaos,
  fornecedores: getGestorFornecedores,
  prazo: getGestorPrazo,
  execucao: getGestorExecucao,
  estornos: getGestorEstornos,
  concentracao: getGestorConcentracao,
  faixas: getGestorFaixas,
  setor: getGestorSetor,
  perfilMpe: getGestorPerfilMpe,
  funcao: getGestorFuncao,
  novos: getGestorNovos,
  sazonalidade: getGestorSazonalidade,
  alertas: getGestorAlertas,
};
type Loaders = typeof loaders;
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
    queryFn: () =>
      unwrap(
        (loaders[kind] as (f: PublicFilters) => Promise<ApiResult<Data<K>>>)(
          filters,
        ),
      ),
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
        queryFn: () => unwrap(getPublicSizeValues(filters)),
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
        queryFn: () =>
          unwrap(
            (loaders[kind] as (f: PublicFilters) => Promise<ApiResult<Data<K>>>)(
              filters,
            ),
          ),
      };
    }),
  });
}
