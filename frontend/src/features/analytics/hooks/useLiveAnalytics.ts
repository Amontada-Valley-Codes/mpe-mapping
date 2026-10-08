"use client";
import { useQuery } from "@tanstack/react-query";
import {
  getMonthly,
  getMunicipalities,
  getParticipation,
  getTerritory,
  type ApiResult,
} from "../api/live";
import type { LiveFilters } from "../contracts";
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
export function useLiveAnalytics(filters: LiveFilters, territoryOnly: boolean) {
  const municipalities = useQuery({
    ...options,
    queryKey: ["atlas-live", "municipalities"],
    queryFn: () => unwrap(getMunicipalities()),
    staleTime: 3_600_000,
  });
  const monthly = useQuery({
    ...options,
    queryKey: ["atlas-live", "monthly", filters],
    queryFn: () => unwrap(getMonthly(filters)),
    enabled: !territoryOnly,
  });
  const participation = useQuery({
    ...options,
    queryKey: ["atlas-live", "participation", filters],
    queryFn: () => unwrap(getParticipation(filters)),
    enabled: !territoryOnly,
  });
  const territory = useQuery({
    ...options,
    queryKey: ["atlas-live", "territory", filters],
    queryFn: () => unwrap(getTerritory(filters)),
  });
  return { municipalities, monthly, participation, territory };
}
