import type { ContractRecord, AnalyticsFilters } from "./types";
export function filterContracts(
  records: ContractRecord[],
  filters: AnalyticsFilters,
) {
  return records.filter(
    (r) =>
      String(r.year) === filters.year &&
      (!filters.state || r.state === filters.state) &&
      (!filters.city || r.city === filters.city) &&
      (!filters.size || r.size === filters.size),
  );
}
