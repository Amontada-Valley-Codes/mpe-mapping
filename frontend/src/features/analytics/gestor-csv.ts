import { NOTA_LONGA } from "./natureza";
import type { SizeRecord } from "./public-contracts";
import { sizeMeta, sortSizes } from "./sizes";
import {
  groupOrigin,
  natureName,
  qualityHelp,
  sizeShares,
  titleCase,
  type AnnualRecord,
  type DiagnosticRecord,
  type NatureRecord,
  type OriginRecord,
} from "./gestor-contracts";
import type { MonthlyRecord } from "./contracts";

// Planilhas do Gestor Público: o mesmo conteúdo de cada tela, em tabelas
// simples. ME e EPP sempre em colunas separadas, nunca somados.
// Formato brasileiro: ";" separa colunas e "," separa decimais, para abrir
// direto no Excel/LibreOffice em português.

type Cell = string | number | null;
export type CsvBlock = { title: string; head: string[]; rows: Cell[][] };

function cell(value: Cell) {
  if (value === null) return '"Sem dado"';
  const raw =
    typeof value === "number"
      ? String(Math.round(value * 100) / 100).replace(".", ",")
      : value;
  // Evita que a planilha interprete o texto como fórmula.
  const safe =
    /^[=+@\-\t\r\n]/.test(raw) && typeof value !== "number" ? "'" + raw : raw;
  return '"' + safe.replaceAll('"', '""') + '"';
}

export function toCsv(
  title: string,
  meta: [string, string][],
  blocks: CsvBlock[],
) {
  const lines: Cell[][] = [
    [`Atlas — ${title}`],
    ...meta.map(([k, v]) => [k, v]),
  ];
  for (const b of blocks) lines.push([], [b.title], b.head, ...b.rows);
  lines.push(
    [],
    [
      'Fonte: despesas empenhadas municipais (TCE-CE), organizadas pelo Atlas. Dado ausente aparece como "Sem dado", não como zero.',
    ],
    [NOTA_LONGA],
  );
  return "﻿" + lines.map((l) => l.map(cell).join(";")).join("\r\n");
}

const pct1 = (v: number) => Math.round(v * 10) / 10;

export function sizeBlock(
  values: SizeRecord[],
  companies?: SizeRecord[],
): CsvBlock {
  return {
    title: "Valor empenhado por porte da empresa",
    head: [
      "Porte",
      "Valor empenhado (R$)",
      "% do valor",
      "Empresas vencedoras",
    ],
    rows: sizeShares(sortSizes(values), companies).map((r) => [
      sizeMeta(r.label).label,
      r.value,
      pct1(r.share),
      r.label === "NÃO INFORMADO" ? null : r.companies,
    ]),
  };
}

export function averageBlock(rows: SizeRecord[]): CsvBlock {
  return {
    title: "Valor médio por empresa fornecedora",
    head: ["Porte", "Valor médio (R$)"],
    rows: sortSizes(rows).map((r) => [sizeMeta(r.label).label, r.value]),
  };
}

export function originBlocks(
  rows: OriginRecord[],
  municipality?: string,
): CsvBlock[] {
  return [
    {
      title: "Valor por local do fornecedor",
      head: ["Local", "Valor empenhado (R$)", "% do valor"],
      rows: groupOrigin(rows, municipality).map((g) => [
        g.label,
        g.value,
        pct1(g.share),
      ]),
    },
    {
      title: "Cidades fornecedoras",
      head: ["Cidade", "UF", "Valor empenhado (R$)", "% do valor", "Empresas"],
      rows: [...rows]
        .sort((a, b) => b.valor_total - a.valor_total)
        .map((r) => [
          r.municipio ? titleCase(r.municipio) : "Local não informado",
          r.uf ?? "",
          r.valor_total,
          pct1(r.percentual_financeiro),
          r.municipio ? (r.quantidade_empresas ?? null) : null,
        ]),
    },
  ];
}

export function natureBlock(rows: NatureRecord[]): CsvBlock {
  return {
    title: "Natureza das despesas",
    head: [
      "Código",
      "Natureza da despesa",
      "Valor empenhado (R$)",
      "% do total",
      "Licitações",
    ],
    rows: [...rows]
      .sort((a, b) => b.valor_total - a.valor_total)
      .map((r) => [
        r.codigo_natureza == null ? "" : String(r.codigo_natureza),
        natureName(r),
        r.valor_total,
        pct1(r.percentual_total),
        r.quantidade_licitacoes ?? null,
      ]),
  };
}

export function qualityBlock(rows: DiagnosticRecord[]): CsvBlock {
  return {
    title: "Qualidade dos dados",
    head: ["Indicador", "Explicação", "Valor"],
    rows: rows.map((r) => {
      const h = qualityHelp(r.indicador);
      return [h.title, h.text, r.valor];
    }),
  };
}

export function yearsBlock(
  byYear: { year: number; values: SizeRecord[] }[],
): CsvBlock {
  const labels = ["ME", "EPP", "DEMAIS", "NÃO INFORMADO"];
  return {
    title: "Valor e participação de cada porte, por ano",
    head: [
      "Ano",
      ...labels.map((l) => `${sizeMeta(l).short} (R$)`),
      "Total (R$)",
      ...labels.map((l) => `${sizeMeta(l).short} (% do valor)`),
    ],
    rows: byYear.map(({ year, values }) => {
      const shares = sizeShares(values);
      const get = (l: string) => shares.find((s) => s.label === l);
      return [
        String(year),
        ...labels.map((l) => get(l)?.value ?? null),
        shares.reduce((t, s) => t + s.value, 0),
        ...labels.map((l) => (get(l) ? pct1(get(l)!.share) : null)),
      ];
    }),
  };
}

export function monthlyBlock(rows: MonthlyRecord[]): CsvBlock {
  return {
    title: "Valor empenhado mês a mês",
    head: ["Mês", "Valor empenhado (R$)", "Licitações", "Itens"],
    rows: [...rows]
      .sort((a, b) => a.mes.localeCompare(b.mes))
      .map((r) => [
        r.mes.slice(5) + "/" + r.mes.slice(0, 4),
        r.valor_total,
        r.quantidade_licitacoes,
        r.quantidade_itens,
      ]),
  };
}

export function annualTotalsBlock(rows: AnnualRecord[]): CsvBlock {
  return {
    title: "Totais por ano",
    head: ["Ano", "Valor empenhado (R$)", "Licitações", "Itens"],
    rows: rows.map((r) => [
      String(r.ano),
      r.valor_total,
      r.quantidade_licitacoes ?? null,
      r.quantidade_itens ?? null,
    ]),
  };
}
