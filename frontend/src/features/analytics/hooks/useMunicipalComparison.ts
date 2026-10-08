"use client";
import { useQuery } from "@tanstack/react-query";
import { getMunicipalComparison } from "../api/comparison";
import type {
  ComparisonInput,
  ComparisonSection,
} from "../comparison-contracts";
export function useMunicipalComparison(
  section: ComparisonSection,
  input: ComparisonInput,
) {
  return useQuery({
    queryKey: ["atlas-comparison", section, input],
    queryFn: async () => {
      const result = await getMunicipalComparison(section, input);
      if (!result.ok) throw new Error(result.message);
      return result.data;
    },
    staleTime: 120000,
    retry: false,
    refetchOnWindowFocus: false,
  });
}
