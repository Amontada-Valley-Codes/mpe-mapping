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
  type OriginKindRecord,
  type OriginRecord,
} from "./gestor-contracts";
import type { MonthlyRecord } from "./contracts";
import type {
  FornecedorRecord,
  OrgaoRecord,
  PrazoRecord,
} from "./execucao-contracts";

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
      'Fonte: despesas pagas municipais (TCE-CE), organizadas pelo Atlas. Dado ausente aparece como "Sem dado", não como zero.',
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
    title: "Valor pago por porte da empresa",
    head: [
      "Porte",
      "Valor pago (R$)",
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

export function originBlocks({
  cities,
  kinds,
  municipality,
  stateRank,
}: {
  /** `analise/origem-municipio`: uma linha por cidade sede do fornecedor. */
  cities: OriginRecord[] | null;
  /** `analise/origem`: LOCAL (código IBGE), CEARÁ, OUTRA UF, NÃO INFORMADO. */
  kinds: OriginKindRecord[] | null;
  /** Nome do município escolhido; ausente = todas as prefeituras. */
  municipality?: string;
  /** Posição das empresas do município no ranking do estado inteiro. */
  stateRank?: { position: number; of: number; share: number } | null;
}): CsvBlock[] {
  const blocks: CsvBlock[] = [];
  if (kinds?.length)
    blocks.push({
      title: municipality
        ? `Valor pago por ${municipality}, pelo local do fornecedor`
        : "Valor pago pelas prefeituras, pelo local do fornecedor",
      head: ["Local", "Valor pago (R$)", "% do valor"],
      rows: groupOrigin(kinds, municipality, !!municipality).map((g) => [
        g.label,
        g.value,
        pct1(g.share),
      ]),
    });
  if (cities?.length)
    blocks.push({
      title: municipality
        ? `Cidades fornecedoras de ${municipality} (% do que ${municipality} pagou)`
        : "Cidades que mais vendem para as prefeituras (% do total pago pelas prefeituras)",
      head: ["Cidade", "UF", "Valor pago (R$)", "% do valor", "Empresas"],
      rows: [...cities]
        .sort((a, b) => b.valor_total - a.valor_total)
        .map((r) => [
          r.municipio ? titleCase(r.municipio) : "Local não informado",
          r.uf ?? "",
          r.valor_total,
          pct1(r.percentual_financeiro),
          r.municipio ? (r.quantidade_empresas ?? null) : null,
        ]),
    });
  if (municipality && stateRank)
    blocks.push({
      title: `Empresas de ${municipality} no ranking do estado (compras de todas as prefeituras)`,
      head: ["Posição", "Cidades fornecedoras", "% do valor do estado"],
      rows: [[`${stateRank.position}º`, stateRank.of, pct1(stateRank.share)]],
    });
  return blocks;
}

export function natureBlock(rows: NatureRecord[]): CsvBlock {
  return {
    title: "Natureza das despesas",
    head: [
      "Código",
      "Natureza da despesa",
      "Valor pago (R$)",
      "% do total",
      "Empenhos",
    ],
    rows: [...rows]
      .sort((a, b) => b.valor_total - a.valor_total)
      .map((r) => [
        r.codigo_natureza == null ? "" : String(r.codigo_natureza),
        natureName(r),
        r.valor_total,
        pct1(r.percentual_total),
        r.quantidade_empenhos ?? null,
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
    title: "Valor pago mês a mês",
    head: ["Mês", "Valor pago (R$)"],
    rows: [...rows]
      .sort((a, b) => a.mes.localeCompare(b.mes))
      .map((r) => [
        r.mes.slice(5) + "/" + r.mes.slice(0, 4),
        r.valor_total,
      ]),
  };
}

export function annualTotalsBlock(rows: AnnualRecord[]): CsvBlock {
  return {
    title: "Totais por ano",
    head: ["Ano", "Valor pago (R$)"],
    rows: rows.map((r) => [String(r.ano), r.valor_total]),
  };
}

export function orgaosBlock(
  rows: OrgaoRecord[],
  /** Código do município → nome; com todos os municípios, vira uma coluna. */
  cityOf?: (code: string | null) => string,
): CsvBlock {
  return {
    title: "Valor pago por órgão e parte das MPEs",
    head: [
      ...(cityOf ? ["Município"] : []),
      "Órgão",
      "Valor pago (R$)",
      "Valor para MPEs (R$)",
      "% para MPEs",
    ],
    rows: [...rows]
      .sort((a, b) => b.valor_pago - a.valor_pago)
      .map((r) => [
        ...(cityOf ? [cityOf(r.codigo_municipio)] : []),
        r.orgao ? titleCase(r.orgao) : "Não informado",
        r.valor_pago,
        r.valor_mpe,
        r.share_mpe == null ? null : pct1(r.share_mpe),
      ]),
  };
}

export function fornecedoresBlock(rows: FornecedorRecord[]): CsvBlock {
  return {
    title: "Fornecedores que mais receberam",
    head: ["Posição", "Fornecedor", "CNPJ", "Porte", "Valor pago (R$)", "% do valor", "% acumulado"],
    rows: rows.map((r, i) => [
      String(r.posicao ?? i + 1),
      r.razao_social ? titleCase(r.razao_social) : "Não informado",
      r.cnpj ?? "",
      sizeMeta(r.porte ?? "NÃO INFORMADO").label,
      r.valor_pago,
      r.percentual_valor == null ? null : pct1(r.percentual_valor),
      r.percentual_acumulado == null ? null : pct1(r.percentual_acumulado),
    ]),
  };
}

export function prazoBlock(rows: PrazoRecord[]): CsvBlock {
  return {
    title: "Dias entre o empenho e o pagamento",
    head: ["Grupo", "Pagamentos", "Mediana (dias)", "Média (dias)", "P25 (dias)", "P75 (dias)", "P90 (dias)"],
    rows: rows.map((r) => [
      r.grupo,
      r.qtd,
      r.mediana_dias,
      r.media_dias,
      r.p25_dias,
      r.p75_dias,
      r.p90_dias,
    ]),
  };
}

/** Bloco que lista o que não veio, para a planilha nunca sair incompleta em silêncio. */
export function missingBlock(names: string[]): CsvBlock | null {
  if (!names.length) return null;
  return {
    title: "Blocos que não puderam ser carregados",
    head: ["Bloco", "Situação"],
    rows: names.map((n) => [n, "Sem dado: a fonte não respondeu. Tente exportar de novo."]),
  };
}
