"use server";
import type { z } from "zod";
import { getGestorAccess } from "@/features/billing/server/gestor-access";
import { http, isNotFound } from "@/shared/lib/http";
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
  originKindSchema,
  originSchema,
  rankInState,
  titleCase,
  yearsBetween,
} from "../gestor-contracts";
import {
  annualTotalsBlock,
  averageBlock,
  fornecedoresBlock,
  missingBlock,
  monthlyBlock,
  natureBlock,
  orgaosBlock,
  originBlocks,
  prazoBlock,
  qualityBlock,
  sizeBlock,
  toCsv,
  yearsBlock,
  type CsvBlock,
} from "../gestor-csv";
import {
  fornecedoresSchema,
  orgaosSchema,
  prazoSchema,
} from "../execucao-contracts";

export type GestorExportSection =
  | "overview"
  | "evolution"
  | "origin"
  | "nature"
  | "execution"
  | "diagnostics";

const TITLES: Record<GestorExportSection, string> = {
  overview: "Visão geral",
  evolution: "Evolução",
  origin: "Origem dos fornecedores",
  nature: "Natureza das despesas",
  execution: "Órgãos e fornecedores",
  diagnostics: "Qualidade dos dados",
};

/**
 * Lê uma análise. Recorte sem despesa (404) é vazio; qualquer outra falha
 * devolve null e entra na lista `missing`, que vai para a planilha.
 */
function reader(missing: string[]) {
  return async function read<S extends z.ZodTypeAny>(
    path: string,
    filters: PublicFilters,
    schema: S,
    /** Nome do bloco na lista do que faltou. */
    label: string,
    extra = "",
  ): Promise<z.output<S> | null> {
    try {
      return schema.parse(
        await http(
          `/dashboard/${path}?${[publicQuery(filters), extra].filter(Boolean).join("&")}`,
        ),
      );
    } catch (error) {
      if (isNotFound(error)) return null;
      if (!missing.includes(label)) missing.push(label);
      return null;
    }
  };
}

/** Código → nome de todos os municípios (para a coluna "Município"). */
async function municipalityNames() {
  try {
    const list = municipalitiesSchema.parse(
      await http("/dashboard/municipios"),
    );
    return new Map(
      list.data.elements.map((m) => [
        m.codigo_municipio,
        m.nome_municipio === m.nome_municipio.toUpperCase()
          ? titleCase(m.nome_municipio)
          : m.nome_municipio,
      ]),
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
  const own = filters.municipality ? name : undefined;
  const missing: string[] = [];
  const read = reader(missing);
  const blocks: (CsvBlock | null)[] = [];

  if (section === "overview") {
    const [values, companies, annual, average, origin, nature] =
      await Promise.all([
        read("graficos/valor-por-porte", filters, valueChartSchema, "Valor por porte"),
        read("graficos/empresas-por-porte", filters, companyChartSchema, "Empresas por porte"),
        read("analise/anual", filters, annualSchema, "Totais por ano"),
        read("graficos/valor-medio-por-empresa", filters, averageSchema, "Valor médio por empresa"),
        read("analise/origem", filters, originKindSchema, "Local do fornecedor"),
        read("analise/natureza", filters, natureSchema, "Natureza das despesas"),
      ]);
    blocks.push(
      values ? sizeBlock(values, companies ?? undefined) : null,
      annual?.length ? annualTotalsBlock(annual) : null,
      average?.length ? averageBlock(average) : null,
      ...originBlocks({ cities: null, kinds: origin, municipality: own }),
      nature?.length ? natureBlock(nature) : null,
    );
  }

  if (section === "evolution") {
    const available = await read(
      "analise/anual",
      { municipality: filters.municipality },
      annualSchema,
      "Anos com dados",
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
          `Valor por porte em ${year}`,
        ),
      })),
    );
    const [monthly, average] = await Promise.all([
      read("analise/mensal", filters, monthlySchema, "Valor mês a mês"),
      read("graficos/valor-medio-por-empresa", filters, averageSchema, "Valor médio por empresa"),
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
    const [cities, kinds, state] = await Promise.all([
      read("analise/origem-municipio", filters, originSchema, "Cidades fornecedoras"),
      read("analise/origem", filters, originKindSchema, "Local do fornecedor"),
      // Mesmo período, todas as prefeituras: posição no ranking do estado.
      own
        ? read(
            "analise/origem-municipio",
            { ...filters, municipality: "" },
            originSchema,
            "Ranking do estado",
          )
        : Promise.resolve(null),
    ]);
    blocks.push(
      ...originBlocks({
        cities,
        kinds,
        municipality: own,
        stateRank: own && state ? rankInState(state, own) : null,
      }),
    );
  }

  if (section === "nature") {
    const nature = await read("analise/natureza", filters, natureSchema, "Natureza das despesas");
    blocks.push(nature?.length ? natureBlock(nature) : null);
  }

  if (section === "diagnostics") {
    const q = await read("analise/diagnostico", filters, diagnosticsSchema, "Qualidade dos dados");
    blocks.push(q?.length ? qualityBlock(q) : null);
  }

  if (section === "execution") {
    const [orgaos, fornecedores, prazo] = await Promise.all([
      read("analise/orgao", filters, orgaosSchema, "Órgãos"),
      read("analise/fornecedores", filters, fornecedoresSchema, "Fornecedores", "top=10"),
      read("analise/prazo", filters, prazoSchema, "Prazo de pagamento"),
    ]);
    const cities = own ? null : await municipalityNames();
    blocks.push(
      orgaos?.length
        ? orgaosBlock(
            orgaos,
            cities ? (code) => (code ? (cities.get(code) ?? code) : "Não informado") : undefined,
          )
        : null,
      fornecedores?.length ? fornecedoresBlock(fornecedores) : null,
      prazo?.length ? prazoBlock(prazo) : null,
    );
  }

  const data = blocks.filter((b): b is CsvBlock => !!b && b.rows.length > 0);
  if (!data.length)
    return {
      ok: false,
      message: missing.length
        ? "A fonte de dados não respondeu. Tente exportar de novo."
        : "Não há dados para exportar neste recorte.",
    };
  const absent = missingBlock(missing);
  const ready = absent ? [...data, absent] : data;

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
