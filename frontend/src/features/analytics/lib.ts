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
export function aggregateContracts(records: ContractRecord[]) {
  const total = records.reduce((s, r) => s + r.value, 0);
  const monthly = Array.from({ length: 12 }, (_, i) => ({
    month: [
      "Jan",
      "Fev",
      "Mar",
      "Abr",
      "Mai",
      "Jun",
      "Jul",
      "Ago",
      "Set",
      "Out",
      "Nov",
      "Dez",
    ][i],
    value: records
      .filter((r) => r.month === i + 1)
      .reduce((s, r) => s + r.value, 0),
  }));
  const bySize = (["ME", "EPP", "Outros"] as const).map((size) => ({
    name: size,
    value: records
      .filter((r) => r.size === size)
      .reduce((s, r) => s + r.value, 0),
    count: records.filter((r) => r.size === size).length,
  }));
  const cities = [...new Set(records.map((r) => r.city))]
    .map((city) => ({
      name: city,
      state: records.find((r) => r.city === city)!.state,
      value: records
        .filter((r) => r.city === city)
        .reduce((s, r) => s + r.value, 0),
      count: records.filter((r) => r.city === city).length,
    }))
    .sort((a, b) => b.value - a.value);
  const categories = [...new Set(records.map((r) => r.category))]
    .map((name) => ({
      name,
      value: records
        .filter((r) => r.category === name)
        .reduce((s, r) => s + r.value, 0),
    }))
    .sort((a, b) => b.value - a.value);
  return {
    total,
    monthly,
    bySize,
    cities,
    categories,
    companies: new Set(records.map((r) => r.company)).size,
    items: records.reduce((s, r) => s + r.items, 0),
  };
}
