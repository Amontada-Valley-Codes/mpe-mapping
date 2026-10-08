"use client";
import { useQuery } from "@tanstack/react-query";
import { getPremiumResource } from "../api/extended";
import type { ResourceId } from "../premium-catalog";
import type { PublicFilters } from "../public-contracts";
export function usePremiumResource(id: ResourceId, filters: PublicFilters) {
  return useQuery({
    queryKey: ["atlas-premium", "resource", id, filters],
    queryFn: async () => {
      const result = await getPremiumResource(id, filters);
      if (!result.ok) throw new Error(result.message);
      return result.data;
    },
    staleTime: 120000,
    retry: false,
    refetchOnWindowFocus: false,
  });
}
