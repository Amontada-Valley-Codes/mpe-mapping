import type { ContractRecord } from "./types";
// Synthetic, reproducible demonstration data. Does not represent actual public expenditure.
const locations = [
  ["Belo Horizonte", "MG", "Sudeste"],
  ["Curitiba", "PR", "Sul"],
  ["Recife", "PE", "Nordeste"],
  ["Campinas", "SP", "Sudeste"],
  ["Salvador", "BA", "Nordeste"],
  ["Goiânia", "GO", "Centro-Oeste"],
  ["Belém", "PA", "Norte"],
] as const;
const categories = [
  "Tecnologia",
  "Suprimentos",
  "Serviços",
  "Alimentação",
  "Mobiliário",
];
const sizes = ["ME", "EPP", "Outros"] as const;
export const contractFixtures: ContractRecord[] = [2025, 2026].flatMap((year) =>
  Array.from({ length: year === 2026 ? 63 : 84 }, (_, i) => {
    const l = locations[i % locations.length];
    return {
      id: `CT-${year}-${String(i + 1).padStart(3, "0")}`,
      year,
      month: Math.floor(i / 7) + 1,
      agency: "Secretaria Municipal de Administração",
      city: l[0],
      state: l[1],
      region: l[2],
      size: sizes[(i + Math.floor(i / 7)) % 3],
      category: categories[i % 5],
      value: 45000 + ((i * 17371 + (year - 2025) * 23451) % 380000),
      company: `Fornecedor demonstrativo ${(i % 24) + 1}`,
      items: 12 + (i % 39),
    };
  }),
);
