import { z } from "zod";
import {
  publicFiltersSchema,
  type PublicFilters,
  selectSizeValue,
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
    overview: ["ME", "EPP", "Outros", "DEMAIS"].flatMap((porte) => [
      {
        key: porte + ".value",
        label: "Valor empenhado · " + porte,
        unit: "BRL" as const,
        description: "Valor do porte retornado pela API, sem somas.",
      },
      {
        key: porte + ".companies",
        label: "Empresas · " + porte,
        unit: "empresas" as const,
        description: "Quantidade do porte retornada pela API, sem agregações.",
      },
    ]),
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
  return [
    {
      category: "Indicadores",
      values: Object.fromEntries(
        ["ME", "EPP", "Outros", "DEMAIS"].flatMap((porte) => [
          [porte + ".value", selectSizeValue(values, porte)],
          [porte + ".companies", selectSizeValue(companies, porte)],
        ]),
      ),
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

// Mesma ordem fixa de cores dos demais gráficos do Atlas.
export const comparisonColors = ["#1677ff", "#0c9aa3", "#c47f0a", "#5b6fd6"];
