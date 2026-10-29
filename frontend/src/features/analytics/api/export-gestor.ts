"use server";
import type { z } from "zod";
import { getGestorAccess } from "@/features/billing/server/gestor-access";
import { http } from "@/shared/lib/http";
import { municipalitiesSchema, monthlySchema } from "../contracts";
import {
  companyChartSchema,
  periodLabel,
  publicFiltersSchema,
  publicQuery,
  valueChartSchema,
  type PublicFilters,
} from "../public-contracts";
import {
  annualSchema,
  averageSchema,
  diagnosticsSchema,
  natureSchema,
  originSchema,
  titleCase,
  yearsBetween,
} from "../gestor-contracts";
import {
  annualTotalsBlock,
  averageBlock,
  monthlyBlock,
  natureBlock,
  originBlocks,
  qualityBlock,
  sizeBlock,
  toCsv,
  yearsBlock,
  type CsvBlock,
} from "../gestor-csv";

export type GestorExportSection =
  "overview" | "evolution" | "origin" | "nature" | "diagnostics";

const TITLES: Record<GestorExportSection, string> = {
  overview: "Visão geral",
  evolution: "Evolução",
  origin: "Origem dos fornecedores",
  nature: "Natureza das despesas",
  diagnostics: "Qualidade dos dados",
};

/** Lê uma análise; devolve null se a fonte falhar (ex.: período sem dados). */
async function read<S extends z.ZodTypeAny>(
  path: string,
  filters: PublicFilters,
  schema: S,
): Promise<z.output<S> | null> {
  try {
    return schema.parse(
      await http(`/dashboard/${path}?${publicQuery(filters)}`),
    );
  } catch {
    return null;
  }
}

async function municipalityName(code: string) {
  if (!code) return "Todos os municípios";
  try {
    const list = municipalitiesSchema.parse(
      await http("/dashboard/municipios"),
    );
    const name = list.data.elements.find(
      (m) => m.codigo_municipio === code,
    )?.nome_municipio;
    if (!name) return code;
    return name === name.toUpperCase() ? titleCase(name) : name;
  } catch {
    return code;
  }
}

/** Planilha CSV com o mesmo conteúdo da tela do Gestor. */
export async function exportGestorSection(
  section: GestorExportSection,
  filters: PublicFilters,
): Promise<
  | { ok: true; csv: string; filename: string }
  | { ok: false; message: string; premiumRequired?: boolean }
> {
  if (!(await getGestorAccess()).premium)
    return {
      ok: false,
      premiumRequired: true,
      message: "Exportação disponível no plano Gestor Público.",
    };
  if (
    !Object.hasOwn(TITLES, section) ||
    !publicFiltersSchema.safeParse(filters).success
  )
    return { ok: false, message: "Revise os filtros da exportação." };

  const name = await municipalityName(filters.municipality);
  const blocks: (CsvBlock | null)[] = [];

  if (section === "overview") {
    const [values, companies, annual, average, origin, nature] =
      await Promise.all([
        read("graficos/valor-por-porte", filters, valueChartSchema),
        read("graficos/empresas-por-porte", filters, companyChartSchema),
        read("analise/anual", filters, annualSchema),
        read("graficos/valor-medio-por-empresa", filters, averageSchema),
        read("analise/origem-municipio", filters, originSchema),
        read("analise/natureza", filters, natureSchema),
      ]);
    blocks.push(
      values ? sizeBlock(values, companies ?? undefined) : null,
      annual?.length ? annualTotalsBlock(annual) : null,
      average?.length ? averageBlock(average) : null,
      ...(origin?.length
        ? originBlocks(origin, filters.municipality ? name : undefined)
        : []),
      nature?.length ? natureBlock(nature) : null,
    );
  }

  if (section === "evolution") {
    const available = await read(
      "analise/anual",
      { municipality: filters.municipality },
      annualSchema,
    );
    const withData = (available ?? [])
      .filter((r) => (r.valor_total ?? 0) > 0)
      .map((r) => r.ano);
    const years =
      filters.startYear === undefined
        ? withData
        : yearsBetween(filters.startYear, filters.endYear).filter((y) =>
            withData.includes(y),
          );
    const byYear = await Promise.all(
      years.map(async (year) => ({
        year,
        values: await read(
          "graficos/valor-por-porte",
          {
            municipality: filters.municipality,
            startYear: year,
            endYear: year,
          },
          valueChartSchema,
        ),
      })),
    );
    const [monthly, average] = await Promise.all([
      read("analise/mensal", filters, monthlySchema),
      read("graficos/valor-medio-por-empresa", filters, averageSchema),
    ]);
    const ok = byYear.filter(
      (y): y is { year: number; values: NonNullable<typeof y.values> } =>
        !!y.values?.length,
    );
    blocks.push(
      ok.length ? yearsBlock(ok) : null,
      monthly?.data.length ? monthlyBlock(monthly.data) : null,
      average?.length ? averageBlock(average) : null,
    );
  }

  if (section === "origin") {
    const origin = await read("analise/origem-municipio", filters, originSchema);
    blocks.push(
      ...(origin?.length
        ? originBlocks(origin, filters.municipality ? name : undefined)
        : []),
    );
  }

  if (section === "nature") {
    const nature = await read("analise/natureza", filters, natureSchema);
    blocks.push(nature?.length ? natureBlock(nature) : null);
  }

  if (section === "diagnostics") {
    const q = await read("analise/diagnostico", filters, diagnosticsSchema);
    blocks.push(q?.length ? qualityBlock(q) : null);
  }

  const ready = blocks.filter((b): b is CsvBlock => !!b && b.rows.length > 0);
  if (!ready.length)
    return { ok: false, message: "Não há dados para exportar neste recorte." };

  const slug = (s: string) =>
    s
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
  return {
    ok: true,
    csv: toCsv(
      TITLES[section],
      [
        ["Município", name],
        ["Período", periodLabel(filters)],
      ],
      ready,
    ),
    filename: `atlas-${slug(TITLES[section])}-${slug(name)}-${slug(periodLabel(filters))}.csv`,
  };
}
