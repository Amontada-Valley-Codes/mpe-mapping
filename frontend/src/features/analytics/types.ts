export type ContractRecord = {
  id: string;
  year: number;
  month: number;
  agency: string;
  city: string;
  state: string;
  region: string;
  size: "ME" | "EPP" | "Outros";
  category: string;
  value: number;
  company: string;
  items: number;
};
export type AnalyticsFilters = {
  year: string;
  state: string;
  city: string;
  size: string;
};
