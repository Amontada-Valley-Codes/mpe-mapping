import { z } from "zod";
import type { SizeRecord } from "./public-contracts";
import { extendedChartSchema } from "./extended-contracts";

// Formatos das análises usadas pelas telas do Gestor Público.
// O backend devolve { data: <resposta da API de dados> }.

const amount = z.number().finite();
const count = z.number().finite().nonnegative();

// Origem: a API devolve um município sede por linha (`analise/origem-municipio`);
// o resumo por categoria (LOCAL, CEARÁ...) a tela calcula em `groupOrigin`.
export const originSchema = z
  .object({
    data: z.array(
      z.object({
        municipio_empresa: z.string().nullable(),
        uf_empresa: z.string().nullable(),
        valor_pago: amount,
        qtd_fornecedores: count.nullable().optional(),
        percentual_valor: amount,
      }),
    ),
  })
  .transform((v) =>
    v.data.map((r) => ({
      municipio: r.municipio_empresa,
      uf: r.uf_empresa,
      valor_total: r.valor_pago,
      quantidade_empresas: r.qtd_fornecedores,
      percentual_financeiro: r.percentual_valor,
    })),
  );
export type OriginRecord = z.infer<typeof originSchema>[number];

// Origem por categoria (`analise/origem`): o serviço de dados decide se o
// fornecedor é LOCAL pelo código IBGE da sede, comparado com o do município
// comprador. É a mesma regra do KPI "Participação de MPEs locais".
export const originKindSchema = z
  .object({
    data: z.array(
      z.object({
        origem: z.string(),
        valor_pago: amount,
        qtd_fornecedores: count.nullable().optional(),
      }),
    ),
  })
  .transform((v) =>
    v.data.map((r) => ({
      origem: r.origem.toUpperCase(),
      valor_total: r.valor_pago,
      quantidade_empresas: r.qtd_fornecedores ?? null,
    })),
  );
export type OriginKindRecord = z.infer<typeof originKindSchema>[number];

// Por município contratante (`analise/municipio`): uma linha por município, com
// o valor pago, o valor que foi para MPEs (ME, EPP e MEI) e a participação.
// `share_mpe` vem nulo quando o município não teve despesa no período.
export const municipalityShareSchema = z
  .object({
    data: z.array(
      z.object({
        codigo_municipio: z.string(),
        nome_municipio: z.string().nullable().optional(),
        valor_pago: amount,
        valor_mpe: amount.nullable().optional(),
        share_mpe: amount.nullable().optional(),
      }),
    ),
  })
  .transform((v) =>
    v.data.map((r) => ({
      code: r.codigo_municipio,
      name: r.nome_municipio ?? null,
      value: r.valor_pago,
      mpeValue: r.valor_mpe ?? 0,
      share: r.share_mpe ?? null,
    })),
  );
export type MunicipalityShare = z.infer<typeof municipalityShareSchema>[number];

export const natureSchema = z
  .object({
    data: z.array(
      z.object({
        elemento: z.union([z.string(), z.number()]).nullable(),
        categoria: z.string().nullable(),
        valor_pago: amount,
        qtd_empenhos: count.nullable().optional(),
        percentual_total: amount,
      }),
    ),
  })
  .transform((v) =>
    v.data.map((r) => ({
      codigo_natureza: r.elemento,
      descricao_natureza: r.categoria,
      valor_total: r.valor_pago,
      quantidade_empenhos: r.qtd_empenhos,
      percentual_total: r.percentual_total,
    })),
  );
export type NatureRecord = z.infer<typeof natureSchema>[number];

export const diagnosticsSchema = z
  .object({
    data: z.array(
      z.object({ indicador: z.string(), valor: z.number().finite().nullable() }),
    ),
  })
  // null = "sem base para calcular" (contrato da API); nunca vira zero.
  .transform((v) =>
    v.data.map((r) => ({ indicador: r.indicador, valor: r.valor })),
  );
export type DiagnosticRecord = z.infer<typeof diagnosticsSchema>[number];

export const annualSchema = z
  .object({
    data: z.array(
      z.object({
        ano: z.number().int(),
        valor_total: amount.nullable(),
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
  // Um trace por porte (barras coloridas): juntamos todos.
  const points = chart.series.flatMap((serie) => serie.points);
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
 * Agrupa o valor pelo local do fornecedor, a partir de `analise/origem`.
 * Com um município escolhido, separa o próprio município (LOCAL, pelo código
 * IBGE) do resto do Ceará. Com todos os municípios, LOCAL e CEARÁ viram
 * "No Ceará", e `localShare` diz quanto ficou na própria cidade compradora.
 * `municipality` serve só para o rótulo ("Em Caucaia").
 */
export function groupOrigin(
  rows: OriginKindRecord[],
  municipality?: string | null,
  /** Com um município escolhido, mesmo que o nome ainda não tenha carregado. */
  scoped = !!municipality,
): OriginGroup[] {
  const total = rows.reduce((s, r) => s + r.valor_total, 0);
  const sum = (...kinds: string[]) =>
    rows
      .filter((r) => kinds.includes(r.origem))
      .reduce((s, r) => s + r.valor_total, 0);
  const groups: Omit<OriginGroup, "share">[] = [
    ...(scoped
      ? [
          {
            key: "local" as const,
            label: municipality ? `Em ${municipality}` : "No próprio município",
            value: sum("LOCAL"),
            color: "#001e2d",
          },
        ]
      : []),
    {
      key: "ceara",
      label: scoped ? "Outros municípios do Ceará" : "No Ceará",
      value: scoped ? sum("CEARÁ", "CEARA") : sum("LOCAL", "CEARÁ", "CEARA"),
      color: "#1677ff",
    },
    {
      key: "fora",
      label: "Outros estados",
      value: sum("OUTRA UF"),
      color: "#7a8ea3",
    },
    {
      key: "ni",
      label: "Local não informado",
      value: sum("NÃO INFORMADO", "NAO INFORMADO"),
      color: "#c9d5e0",
    },
  ];
  return groups
    .filter((g) => g.key !== "ni" || g.value > 0)
    .map((g) => ({ ...g, share: total > 0 ? (g.value / total) * 100 : 0 }));
}

/** % do valor que ficou com fornecedores da própria cidade compradora. */
export function localShare(rows: OriginKindRecord[]): number | null {
  const total = rows.reduce((s, r) => s + r.valor_total, 0);
  if (!(total > 0)) return null;
  const local = rows
    .filter((r) => r.origem === "LOCAL")
    .reduce((s, r) => s + r.valor_total, 0);
  return (local / total) * 100;
}

/** Posição da cidade no ranking de cidades fornecedoras (todas as prefeituras). */
export function rankInState(rows: OriginRecord[], city: string) {
  const total = rows.reduce((s, r) => s + r.valor_total, 0);
  const named = rows
    .filter((r) => r.municipio && r.uf)
    .sort((a, b) => b.valor_total - a.valor_total);
  const index = named.findIndex(
    (r) => r.uf === "CE" && sameName(r.municipio, city),
  );
  if (index < 0 || !(total > 0)) return null;
  return {
    position: index + 1,
    of: named.length,
    share: (named[index].valor_total / total) * 100,
  };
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

export type QualitySummary = {
  payments: number | null;
  paidValue: number | null;
  unknownSizePct: number | null;
  pendingCompanies: number | null;
  monthsLoaded: number | null;
  monthsNoData: number | null;
  monthsFailed: number | null;
};
const find = (rows: DiagnosticRecord[], test: RegExp) =>
  rows.find((r) => test.test(r.indicador))?.valor ?? null;
export function qualitySummary(rows: DiagnosticRecord[]): QualitySummary {
  return {
    payments: find(rows, /^pagamentos no recorte/i),
    paidValue: find(rows, /^valor pago no recorte/i),
    unknownSizePct: find(rows, /porte desconhecido/i),
    pendingCompanies: find(rows, /cadastro pendente/i),
    monthsLoaded: find(rows, /^meses carregados/i),
    monthsNoData: find(rows, /^meses sem dados/i),
    monthsFailed: find(rows, /^meses com falha/i),
  };
}

const QUALITY_HELP: { test: RegExp; title: string; text: string }[] = [
  {
    test: /^pagamentos no recorte/i,
    title: "Pagamentos analisados",
    text: "Pagamentos a empresas (CNPJ) que sobraram depois de aplicar município e período. É sobre eles que os gráficos são calculados.",
  },
  {
    test: /^valor pago no recorte/i,
    title: "Valor pago no recorte",
    text: "Soma dos pagamentos analisados, sem os estornados.",
  },
  {
    test: /porte desconhecido/i,
    title: "Valor sem porte da empresa",
    text: "Parte do valor pago a fornecedores sem porte no cadastro do OpenCNPJ. Aparece como “Porte não informado” e pode distorcer os percentuais.",
  },
  {
    test: /cadastro pendente/i,
    title: "Empresas com cadastro pendente",
    text: "Fornecedores cuja consulta ao OpenCNPJ ainda não deu resposta.",
  },
  {
    test: /^meses carregados/i,
    title: "Meses carregados",
    text: "Meses que já vieram do TCE-CE para a base, completos ou parciais.",
  },
  {
    test: /^meses sem dados/i,
    title: "Meses sem dados",
    text: "Meses em que a fonte não publicou registros.",
  },
  {
    test: /^meses com falha/i,
    title: "Meses com falha na carga",
    text: "Meses que não foram carregados por erro e precisam ser repetidos.",
  },
  {
    test: /^meses em andamento/i,
    title: "Meses em carga",
    text: "Meses que estão sendo carregados agora.",
  },
  {
    test: /relatórios de limpeza reprovados/i,
    title: "Relatórios de limpeza reprovados",
    text: "Cargas em que a limpeza encontrou problemas e bloqueou a publicação.",
  },
  {
    test: /pagamentos órfãos/i,
    title: "Pagamentos sem empenho",
    text: "Pagamentos que não encontram o empenho de origem na fonte.",
  },
  {
    test: /divergências de estorno/i,
    title: "Estornos divergentes",
    text: "Estornos que não conferem com o pagamento original.",
  },
  {
    test: /prazo negativo/i,
    title: "Pagamentos com prazo negativo",
    text: "Pagamentos com data anterior à do empenho, o que indica erro na fonte.",
  },
];
export function qualityHelp(indicador: string) {
  return (
    QUALITY_HELP.find((h) => h.test.test(indicador)) ?? {
      title: indicador.charAt(0).toUpperCase() + indicador.slice(1),
      text: "",
    }
  );
}
/** Valor do indicador no formato certo: R$, % ou contagem. */
export function qualityValue(row: DiagnosticRecord) {
  if (row.valor === null) return "Sem dado";
  if (/\(R\$\)/.test(row.indicador)) return money(row.valor);
  if (/^%/.test(row.indicador)) return pct(row.valor);
  return int(row.valor);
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
