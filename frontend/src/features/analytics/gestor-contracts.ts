import { z } from "zod";
import type { SizeRecord } from "./public-contracts";
import { extendedChartSchema } from "./extended-contracts";
import { naturezasNovas, origensNovas } from "./dados-novos";

// Formatos das análises usadas pelas telas do Gestor Público.
// O backend devolve { data: <resposta da API de dados> }.

const amount = z.number().finite();
const count = z.number().finite().nonnegative();

export const originSchema = z
  .preprocess(origensNovas, z.object({
    data: z.array(
      z.object({
        municipio: z.string().nullable(),
        uf: z.string().nullable(),
        valor_total: amount,
        quantidade_empresas: count.nullable().optional(),
        percentual_financeiro: amount,
      }),
    ),
  }))
  .transform((v) => v.data);
export type OriginRecord = z.infer<typeof originSchema>[number];

export const natureSchema = z
  .preprocess(naturezasNovas, z.object({
    data: z.array(
      z.object({
        codigo_natureza: z.union([z.string(), z.number()]).nullable(),
        descricao_natureza: z.string().nullable(),
        valor_total: amount,
        quantidade_licitacoes: count.nullable().optional(),
        percentual_total: amount,
      }),
    ),
  }))
  .transform((v) => v.data);
export type NatureRecord = z.infer<typeof natureSchema>[number];

export const diagnosticsSchema = z
  .object({
    data: z.array(
      z.object({
        indicador: z.string(),
        // Números na API nova (alguns com casas decimais, como o %).
        valor: z.union([z.number().finite(), z.string()]).nullable(),
      }),
    ),
  })
  .transform((v) => v.data);
export type DiagnosticRecord = z.infer<typeof diagnosticsSchema>[number];

export const annualSchema = z
  .object({
    data: z.array(
      z.object({
        ano: z.number().int(),
        valor_total: amount.nullable(),
        quantidade_itens: count.nullable().optional(),
        quantidade_licitacoes: count.nullable().optional(),
        // API nova (despesa paga).
        valor_mpe: amount.nullable().optional(),
        share_mpe: amount.nullable().optional(),
        fornecedores_total: count.nullable().optional(),
      }),
    ),
  })
  .transform((v) => [...v.data].sort((a, b) => a.ano - b.ano));
export type AnnualRecord = z.infer<typeof annualSchema>[number];

/** Valor médio por empresa, por porte (gráfico de barras da API). */
export const averageSchema = extendedChartSchema.transform((chart) => {
  // Uma série por porte na API nova; uma série só na antiga.
  const points = chart.series.flatMap((s) => s.points);
  return points
    .filter((p): p is { label: string; value: number } => p.value !== null)
    .map((p) => ({ label: p.label, value: p.value })) as SizeRecord[];
});

// ---------------------------------------------------------------- origem

/** Compara nomes de cidade sem caixa e sem acento. */
export function sameName(a: string | null | undefined, b: string | null | undefined) {
  if (!a || !b) return false;
  const norm = (s: string) =>
    s.normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toUpperCase();
  return norm(a) === norm(b);
}

export type OriginGroup = {
  key: "local" | "ceara" | "fora" | "ni";
  label: string;
  value: number;
  share: number;
  color: string;
};

/**
 * Agrupa o valor pelo local do fornecedor. Com um município escolhido,
 * separa o próprio município do resto do Ceará; com todos os municípios,
 * só dá para separar Ceará, outros estados e local não informado.
 */
export function groupOrigin(
  rows: OriginRecord[],
  municipality?: string,
): OriginGroup[] {
  const total = rows.reduce((s, r) => s + r.valor_total, 0);
  const sum = (pred: (r: OriginRecord) => boolean) =>
    rows.filter(pred).reduce((s, r) => s + r.valor_total, 0);
  const isNi = (r: OriginRecord) => !r.municipio || !r.uf;
  const isLocal = (r: OriginRecord) =>
    !!municipality && r.uf === "CE" && sameName(r.municipio, municipality);
  const groups: Omit<OriginGroup, "share">[] = [
    ...(municipality
      ? [
          {
            key: "local" as const,
            label: `Em ${municipality}`,
            value: sum((r) => !isNi(r) && isLocal(r)),
            color: "#001e2d",
          },
        ]
      : []),
    {
      key: "ceara",
      label: municipality ? "Outros municípios do Ceará" : "No Ceará",
      value: sum((r) => !isNi(r) && r.uf === "CE" && !isLocal(r)),
      color: "#1677ff",
    },
    {
      key: "fora",
      label: "Outros estados",
      value: sum((r) => !isNi(r) && r.uf !== "CE"),
      color: "#7a8ea3",
    },
    {
      key: "ni",
      label: "Local não informado",
      value: sum(isNi),
      color: "#c9d5e0",
    },
  ];
  return groups
    .filter((g) => g.key !== "ni" || g.value > 0)
    .map((g) => ({ ...g, share: total > 0 ? (g.value / total) * 100 : 0 }));
}

/** Cidades que mais fornecem, da maior para a menor (sem o "não informado"). */
export function topCities(rows: OriginRecord[], limit = 10) {
  const total = rows.reduce((s, r) => s + r.valor_total, 0);
  const named = rows
    .filter((r) => r.municipio && r.uf)
    .sort((a, b) => b.valor_total - a.valor_total);
  return {
    total: named.length,
    rows: named.slice(0, limit).map((r) => ({
      name: titleCase(r.municipio!) + " (" + r.uf + ")",
      municipio: r.municipio!,
      uf: r.uf!,
      value: r.valor_total,
      share: total > 0 ? (r.valor_total / total) * 100 : 0,
      companies: r.quantidade_empresas ?? null,
    })),
  };
}

const LOWER = new Set(["de", "da", "do", "das", "dos", "e"]);
/** "SÃO JOSÉ DE MIPIBU" → "São José de Mipibu". */
export function titleCase(value: string) {
  return value
    .toLowerCase()
    .split(/\s+/)
    .map((w, i) =>
      i > 0 && LOWER.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1),
    )
    .join(" ");
}

// ---------------------------------------------------------------- natureza

// Explicação em palavras simples dos elementos de despesa mais comuns.
const NATURE_HELP: Record<string, string> = {
  "30": "Itens que se gastam no dia a dia: combustível, alimentos, remédios, material de escritório e de limpeza.",
  "31": "Prêmios, condecorações e medalhas.",
  "32": "Material comprado para doar à população, como cestas básicas e kits.",
  "33": "Passagens e despesas com deslocamento.",
  "35": "Estudos, pareceres e assessorias técnicas.",
  "36": "Serviços prestados por pessoas físicas, sem vínculo de emprego.",
  "37": "Mão de obra terceirizada: limpeza, vigilância, apoio administrativo.",
  "39": "Serviços contratados de empresas: manutenção, eventos, transporte, locação, publicidade e outros.",
  "40": "Sistemas, internet, telefonia e suporte de informática.",
  "51": "Construção e reforma de prédios, ruas, praças e outras obras.",
  "52": "Bens duráveis: móveis, computadores, veículos e máquinas.",
};
export function natureHelp(code: string | number | null) {
  return code == null ? "" : (NATURE_HELP[String(code).padStart(2, "0")] ?? "");
}
/** "Outros serviços de terceiros - pessoa jurídica" → mantém, só arruma o hífen. */
export function natureName(row: NatureRecord) {
  return (row.descricao_natureza ?? "Natureza não informada").replace(
    / - /g,
    " – ",
  );
}

// ---------------------------------------------------------------- qualidade

/** Indicadores de /analise/diagnostico (base de despesa paga). */
export type QualitySummary = {
  payments: number | null;
  paidValue: number | null;
  unknownSizePct: number | null;
  pendingCompanies: number | null;
  monthsLoaded: number | null;
  monthsNoData: number | null;
  monthsFailed: number | null;
  rejectedReports: number | null;
  orphanPayments: number | null;
  refundDivergences: number | null;
  negativeTerms: number | null;
};
const find = (rows: DiagnosticRecord[], test: RegExp) => {
  const v = rows.find((r) => test.test(r.indicador))?.valor;
  return typeof v === "number" ? v : null;
};
export function qualitySummary(rows: DiagnosticRecord[]): QualitySummary {
  return {
    payments: find(rows, /^pagamentos no recorte/i),
    paidValue: find(rows, /^valor pago no recorte/i),
    unknownSizePct: find(rows, /porte desconhecido/i),
    pendingCompanies: find(rows, /cadastro pendente/i),
    monthsLoaded: find(rows, /^meses carregados/i),
    monthsNoData: find(rows, /^meses sem dados/i),
    monthsFailed: find(rows, /^meses com falha/i),
    rejectedReports: find(rows, /reprovados/i),
    orphanPayments: find(rows, /órfãos/i),
    refundDivergences: find(rows, /divergências de estorno/i),
    negativeTerms: find(rows, /prazo negativo/i),
  };
}

const QUALITY_HELP: {
  test: RegExp;
  title: string;
  text: string;
  unit?: "BRL" | "%";
}[] = [
  {
    test: /^pagamentos no recorte/i,
    title: "Pagamentos analisados",
    text: "Pagamentos feitos pela prefeitura no período e município escolhidos, já sem os estornos.",
  },
  {
    test: /^valor pago no recorte/i,
    title: "Valor pago",
    text: "Soma de todos os pagamentos analisados.",
    unit: "BRL",
  },
  {
    test: /porte desconhecido/i,
    title: "Valor sem porte conhecido",
    text: "Parte do valor paga a empresas cujo porte não foi encontrado no cadastro. Acima de 5%, as participações de ME e EPP podem estar distorcidas.",
    unit: "%",
  },
  {
    test: /cadastro pendente/i,
    title: "Empresas com cadastro pendente",
    text: "Fornecedores cujo porte ainda não foi consultado no cadastro do CNPJ.",
  },
  {
    test: /^meses carregados/i,
    title: "Meses carregados",
    text: "Meses que a fonte (TCE-CE) já publicou e que estão na base.",
  },
  {
    test: /^meses sem dados/i,
    title: "Meses sem dados",
    text: "Meses em que a fonte não publicou pagamentos. Ficam vazios, não viram zero.",
  },
  {
    test: /^meses com falha/i,
    title: "Meses com falha na carga",
    text: "Meses que não puderam ser carregados e precisam ser refeitos.",
  },
  {
    test: /^meses em andamento/i,
    title: "Meses sendo carregados",
    text: "Cargas que ainda não terminaram.",
  },
  {
    test: /reprovados/i,
    title: "Cargas reprovadas na conferência",
    text: "Meses cuja limpeza encontrou problemas e não foram usados.",
  },
  {
    test: /órfãos/i,
    title: "Pagamentos sem empenho",
    text: "Pagamentos que não puderam ser ligados a um empenho. Ficam fora das análises.",
  },
  {
    test: /divergências de estorno/i,
    title: "Estornos que não fecham",
    text: "Estornos cujo valor não bate com o pagamento original.",
  },
  {
    test: /prazo negativo/i,
    title: "Pagamentos antes do empenho",
    text: "Pagamentos com data anterior ao empenho. Ficam fora do cálculo de prazo.",
  },
];
export function qualityHelp(indicador: string): {
  title: string;
  text: string;
  unit?: "BRL" | "%";
} {
  return (
    QUALITY_HELP.find((h) => h.test.test(indicador)) ?? {
      title: indicador.charAt(0).toUpperCase() + indicador.slice(1),
      text: "",
    }
  );
}

// ---------------------------------------------------------------- porte

export type SizeShare = {
  label: string;
  value: number;
  share: number;
  companies: number | null;
};
/** Junta valor e número de empresas por porte, com o % de cada porte no valor. */
export function sizeShares(
  values: SizeRecord[],
  companies?: SizeRecord[],
): SizeShare[] {
  const total = values.reduce((s, r) => s + r.value, 0);
  return values.map((r) => ({
    label: r.label,
    value: r.value,
    share: total > 0 ? (r.value / total) * 100 : 0,
    companies: companies?.find((c) => c.label === r.label)?.value ?? null,
  }));
}

/** Anos de `start` a `end` (inclusive). */
export function yearsBetween(start?: number, end?: number) {
  if (start === undefined || end === undefined || end < start) return [];
  return Array.from({ length: end - start + 1 }, (_, i) => start + i);
}

/** "2026 (parcial)" quando o ano ainda não terminou. */
export function yearLabel(year: number, now = new Date()) {
  return year >= now.getFullYear() ? `${year} (parcial)` : String(year);
}

// ---------------------------------------------------------------- formatos

const money1 = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  notation: "compact",
  maximumFractionDigits: 1,
});
/** "R$ 307,6 mi": valor curto, com uma casa decimal. */
export const money = (value: number) => money1.format(value);
/** "2,7%" */
export const pct = (value: number) =>
  value.toLocaleString("pt-BR", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }) + "%";
/** "1.000" */
export const int = (value: number) => Math.round(value).toLocaleString("pt-BR");
/** "48,6" */
export const dec1 = (value: number) =>
  value.toLocaleString("pt-BR", { maximumFractionDigits: 1, minimumFractionDigits: 1 });

/** "em 2025", "de 2025 a 2026" ou "em todo o período disponível". */
export function inPeriod(filters: { startYear?: number; endYear?: number }) {
  if (filters.startYear === undefined) return "em todo o período disponível";
  if (filters.startYear === filters.endYear) return `em ${filters.startYear}`;
  return `de ${filters.startYear} a ${filters.endYear}`;
}
