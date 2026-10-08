"use client";
import { useQuery } from "@tanstack/react-query";
import { getPremiumMonthly, getPremiumTerritory } from "../api/premium";
import type { ApiResult } from "../api/live";
import type { PublicFilters } from "../public-contracts";
import { usePublicAnalytics } from "./usePublicAnalytics";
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
export function usePremiumAnalytics(
  filters: PublicFilters,
  section = "overview",
  enabled = true,
) {
  const basic = usePublicAnalytics(
  filters,
  enabled && section === "overview",
  true,
);
  const monthly = useQuery({
    ...options,
    enabled: enabled && section === "evolution",
    queryKey: ["atlas-premium", "monthly", filters],
    queryFn: () => unwrap(getPremiumMonthly(filters)),
  });
  const territory = useQuery({
    ...options,
    enabled: section === "territory",
    queryKey: ["atlas-premium", "territory", filters],
    queryFn: () => unwrap(getPremiumTerritory(filters)),
  });
  return { ...basic, monthly, territory };
}
