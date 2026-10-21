"use client";
import { useQuery } from "@tanstack/react-query";
import { getMunicipalities, type ApiResult } from "../api/live";
import {
  getPublicAnnualExpense,
  getPublicSizeValues,
  getPublicSizeCompanies,
} from "../api/public";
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
export function usePublicAnalytics(
  filters: PublicFilters,
  enabled = true,
  includeExpense = false,
) {
  const municipalities = useQuery({
    ...options,
    queryKey: ["atlas-live", "municipalities"],
    queryFn: () => unwrap(getMunicipalities()),
    staleTime: 3_600_000,
  });
  const values = useQuery({
    ...options,
    enabled,
    queryKey: ["atlas-public", "values", filters],
    queryFn: () => unwrap(getPublicSizeValues(filters)),
  });
  const companies = useQuery({
    ...options,
    enabled,
    queryKey: ["atlas-public", "companies", filters],
    queryFn: () => unwrap(getPublicSizeCompanies(filters)),
  });
  const expense = useQuery({
    ...options,
    enabled: enabled && includeExpense,
    queryKey: ["atlas-public", "annual-expense", filters],
    queryFn: () => unwrap(getPublicAnnualExpense(filters)),
  });
  return { municipalities, values, companies, expense };
}
