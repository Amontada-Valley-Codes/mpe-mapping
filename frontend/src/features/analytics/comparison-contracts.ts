import { z } from "zod";
import {
  publicFiltersSchema,
  type PublicFilters,
  sizeTotals,
  type SizeRecord,
} from "./public-contracts";
export const comparisonSections = [
  "overview",
  "evolution",
  "origin",
  "nature",
] as const;
export const comparisonSectionSchema = z.enum(comparisonSections);
export type ComparisonSection = z.infer<typeof comparisonSectionSchema>;
export const comparisonInputSchema = z.object({
  municipalities: z
    .array(z.string().trim().min(1).max(30))
    .min(2, "Selecione pelo menos dois municípios.")
    .max(4, "Compare até quatro municípios.")
    .refine(
      (v) => new Set(v).size === v.length,
      "Selecione municípios diferentes.",
    ),
  period: publicFiltersSchema,
});
export type ComparisonInput = z.infer<typeof comparisonInputSchema>;
export type GestorSelection = {
  mode: "individual" | "comparison";
  municipalities: string[];
};
export const initialSelection: GestorSelection = {
  mode: "individual",
  municipalities: [],
};
export type ComparisonPoint = {
  category: string;
  values: Record<string, number | null>;
};
export type ComparisonResult =
  | { municipality: string; ok: true; points: ComparisonPoint[] }
  | { municipality: string; ok: false; message: string };
export type ComparisonMetric = {
  key: string;
  label: string;
  unit: "BRL" | "%" | "empresas";
  description: string;
};
export const comparisonMetrics: Record<ComparisonSection, ComparisonMetric[]> =
  {
    overview: [
      {
        key: "total",
        label: "Valor empenhado",
        unit: "BRL",
        description:
          "Valor total empenhado no município e período selecionados.",
      },
      {
        key: "mpeValue",
        label: "Valor para ME + EPP",
        unit: "BRL",
        description:
          "Soma dos valores de ME e EPP, sem incluir portes não informados.",
      },
      {
        key: "financialShare",
        label: "Participação financeira ME + EPP",
        unit: "%",
        description:
          "Valor de ME + EPP dividido pelo valor total empenhado de cada município.",
      },
      {
        key: "companies",
        label: "Empresas vencedoras",
        unit: "empresas",
        description:
          "Quantidade de empresas no recorte de cada município. Uma empresa pode aparecer em mais de um município.",
      },
      {
        key: "companyShare",
        label: "Participação de empresas ME + EPP",
        unit: "%",
        description:
          "Quantidade de ME + EPP dividida pelo total de empresas vencedoras de cada município.",
      },
    ],
    evolution: [
      {
        key: "monthlyValue",
        label: "Valor empenhado mensal",
        unit: "BRL",
        description:
          "Mesmos meses e período para os municípios selecionados. Meses ausentes não são considerados zero.",
      },
      {
        key: "annualShare",
        label: "Participação financeira MPE por ano",
        unit: "%",
        description:
          "Valor destinado às MPE dividido pelo valor total do respectivo município em cada ano.",
      },
    ],
    origin: [
      {
        key: "value",
        label: "Valor por origem do fornecedor",
        unit: "BRL",
        description:
          "Valores agrupados pelo município e UF do fornecedor, em cada município contratante selecionado.",
      },
      {
        key: "share",
        label: "Participação por origem",
        unit: "%",
        description:
          "Valor da origem dividido pelo total financeiro do município contratante, conforme a fonte.",
      },
    ],
    nature: [
      {
        key: "value",
        label: "Valor por natureza da despesa",
        unit: "BRL",
        description:
          "Valores das dotações por natureza, conforme a análise do backend; não equivalem necessariamente ao total dos indicadores por porte.",
      },
      {
        key: "share",
        label: "Participação por natureza",
        unit: "%",
        description:
          "Percentual de cada natureza no total informado pela fonte para o respectivo município.",
      },
    ],
  };
export function singleMunicipalityFilters(
  input: ComparisonInput,
  municipality: string,
): PublicFilters {
  return { ...input.period, municipality };
}
export function overviewPoints(
  values: SizeRecord[],
  companies: SizeRecord[],
): ComparisonPoint[] {
  const v = values.length ? sizeTotals(values) : null;
  const c = companies.length ? sizeTotals(companies) : null;
  return [
    {
      category: "Indicadores",
      values: {
        total: v?.total ?? null,
        mpeValue: v?.mpe ?? null,
        financialShare: v?.percent ?? null,
        companies: c?.total ?? null,
        companyShare: c?.percent ?? null,
      },
    },
  ];
}
export function comparisonRows(
  results: ComparisonResult[],
  key: string,
  section: ComparisonSection,
) {
  if (section === "overview")
    return results.map((r) => ({
      category: r.municipality,
      [r.municipality]: r.ok ? (r.points[0]?.values[key] ?? null) : null,
    }));
  const categories = [
    ...new Set(
      results.flatMap((r) =>
        r.ok
          ? r.points
              .filter((p) => Object.hasOwn(p.values, key))
              .map((p) => p.category)
          : [],
      ),
    ),
  ];
  if (section === "evolution" && categories.length > 1) {
    const sorted = [...categories].sort();
    if (key === "monthlyValue") {
      const [firstYear, firstMonth] = sorted[0].split("-").map(Number);
      const [lastYear, lastMonth] = sorted[sorted.length - 1]
        .split("-")
        .map(Number);
      for (
        let month = firstYear * 12 + firstMonth - 1;
        month <= lastYear * 12 + lastMonth - 1;
        month++
      ) {
        const category =
          String(Math.floor(month / 12)) +
          "-" +
          String((month % 12) + 1).padStart(2, "0");
        if (!categories.includes(category)) categories.push(category);
      }
    } else {
      for (
        let year = Number(sorted[0]);
        year <= Number(sorted[sorted.length - 1]);
        year++
      )
        if (!categories.includes(String(year))) categories.push(String(year));
    }
  }
  return categories
    .sort()
    .map((category) =>
      Object.fromEntries([
        ["category", category],
        ...results.map((r) => [
          r.municipality,
          r.ok
            ? (r.points.find(
                (p) => p.category === category && Object.hasOwn(p.values, key),
              )?.values[key] ?? null)
            : null,
        ]),
      ]),
    ) as ({ category: string } & Record<string, string | number | null>)[];
}
export function formatComparison(
  value: number | null | undefined,
  unit: ComparisonMetric["unit"],
) {
  if (value == null) return "Sem dados";
  if (unit === "BRL")
    return Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
      maximumFractionDigits: 2,
    }).format(value);
  return (
    value.toLocaleString("pt-BR", { maximumFractionDigits: 2 }) +
    (unit === "%" ? "%" : "")
  );
}

export const comparisonColors = ["#2563eb", "#0e7490", "#7c3aed", "#b45309"];
