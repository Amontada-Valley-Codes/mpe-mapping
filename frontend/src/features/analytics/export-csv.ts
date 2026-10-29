import { NOTA_LONGA } from "./natureza";
import type { MonthlyRecord, TerritoryRecord } from "./contracts";
import {
  periodLabel,
  type PublicFilters,
  type SizeRecord,
} from "./public-contracts";
function cell(value: string | number) {
  const raw = String(value);
  const safe = /^[=+@\-\t\r\n]/.test(raw) ? "'" + raw : raw;
  return '"' + safe.replaceAll('"', '""') + '"';
}
export function analyticsCsv(
  filters: PublicFilters,
  values: SizeRecord[],
  companies: SizeRecord[],
  advanced?: { monthly: MonthlyRecord[]; territory: TerritoryRecord[] },
) {
  const rows: (string | number)[][] = [
    ["Atlas — Poder Público"],
    ["Código do município", filters.municipality || "Todos os municípios"],
    ["Período", periodLabel(filters)],
    ["Métrica", "Porte", "Valor", "Unidade"],
    ...values.map((r) => [
      "Valor empenhado",
      r.label,
      r.value.toFixed(2).replace(".", ","),
      "BRL",
    ]),
    ...companies.map((r) => ["Empresas", r.label, r.value, "empresas"]),
  ];
  if (advanced) {
    rows.push(
      [],
      ["Evolução mensal"],
      ["Mês", "Valor empenhado (BRL)", "Itens", "Licitações"],
    );
    for (const r of advanced.monthly)
      rows.push([
        r.mes,
        r.valor_total.toFixed(2).replace(".", ","),
        r.quantidade_itens,
        r.quantidade_licitacoes,
      ]);
    rows.push(
      [],
      ["Distribuição territorial"],
      ["Código do município", "Valor empenhado (BRL)", "Itens", "Licitações"],
    );
    for (const r of advanced.territory)
      rows.push([
        r.codigo_municipio,
        r.valor_total.toFixed(2).replace(".", ","),
        r.quantidade_itens,
        r.quantidade_licitacoes,
      ]);
  }
  rows.push([], [NOTA_LONGA]);
  return "\uFEFF" + rows.map((row) => row.map(cell).join(";")).join("\r\n");
}
