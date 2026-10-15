
"use client";

import type {
  MonthlyRecord,
  ParticipationRecord,
} from "../contracts";
import type { PublicFilters } from "../public-contracts";
import { usePremiumResource } from "../hooks/usePremiumResource";
import { ChartAreaInteractive } from "./chart-area-interactive";
import { Feedback } from "@/shared/components/Feedback";
import { currency } from "@/shared/config/product";
import { compactCurrency } from "../sizes";
import { monthLabel } from "../chart-theme";

const colors = ["#1677ff", "#3ba5a4", "#9cadc1"];

const percent = (value: number) =>
  value.toLocaleString("pt-BR", {
    maximumFractionDigits: 1,
  }) + "%";

type AnnualIndicators = {
  ano?: number | string;
  valor_total?: number | null;
  quantidade_itens?: number | null;
};

export function EmptyAnalysis() {
  return (
    <Feedback
      title="Sem dados para este recorte"
      description="Escolha outro ano ou município para consultar a base disponível."
    />
  );
}

export function MonthlyAnalysisWithAnnual({
  rows,
  year,
  period,
  filters,
}: {
  rows: MonthlyRecord[];
  year: number;
  period?: string;
  filters: PublicFilters;
}) {
  const annual = usePremiumResource("annual", filters);

  const annualData: unknown =
    annual.data?.kind === "analysis"
      ? annual.data.value
      : null;

  const records: AnnualIndicators[] = Array.isArray(annualData)
    ? annualData.filter(
        (item): item is AnnualIndicators =>
          item !== null &&
          typeof item === "object" &&
          !Array.isArray(item),
      )
    : annualData !== null &&
        typeof annualData === "object" &&
        !Array.isArray(annualData)
      ? [annualData as AnnualIndicators]
      : [];

  const sameYear =
    filters.startYear !== undefined &&
    filters.startYear === filters.endYear;

  const matches = records.filter(
    (item) => Number(item.ano) === year,
  );

  const record =
    sameYear && matches.length === 1
      ? matches[0]
      : null;

  const totalValue =
    typeof record?.valor_total === "number" &&
    Number.isFinite(record.valor_total)
      ? record.valor_total
      : null;

  const totalItems =
    typeof record?.quantidade_itens === "number" &&
    Number.isFinite(record.quantidade_itens)
      ? record.quantidade_itens
      : null;

  return (
    <MonthlyAnalysis
      rows={rows}
      year={year}
      period={period}
      totalValue={totalValue}
      totalItems={totalItems}
      loadingAnnual={annual.isPending && sameYear}
    />
  );
}

export function MonthlyAnalysis({
  rows,
  year,
  period,
  totalValue,
  totalItems,
  loadingAnnual = false,
}: {
  rows: MonthlyRecord[];
  year: number;
  period?: string;
  totalValue?: number | null;
  totalItems?: number | null;
  loadingAnnual?: boolean;
}) {
  if (!rows.length) return <EmptyAnalysis />;

  const ordered = [...rows].sort((a, b) =>
    a.mes.localeCompare(b.mes),
  );
  const peak = ordered.reduce((top, row) =>
    row.valor_total > top.valor_total ? row : top,
  );

  return (
    <section className="grid min-w-0 gap-6 rounded-2xl border border-line bg-white p-6 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.4fr)] lg:gap-10">
      <div>
        <h2 className="text-xl font-semibold">Quanto foi empenhado</h2>
        <p className="mt-1 text-[15px] text-muted-foreground">
          {period ?? year}
        </p>

        {loadingAnnual ? (
          <div
            role="status"
            aria-label="Carregando valor empenhado"
            className="mt-5 h-12 w-56 animate-pulse rounded-lg bg-canvas"
          />
        ) : totalValue == null ? (
          <p className="mt-5 text-[15px]">
            O total do período aparece quando o filtro cobre um único ano.
          </p>
        ) : (
          <>
            <p className="ds-display mt-5 text-[40px] leading-none font-semibold tabular-nums">
              {compactCurrency(totalValue)}
            </p>
            <p className="mt-2 text-sm text-muted-foreground tabular-nums">
              {currency(totalValue)}
            </p>
          </>
        )}

        <dl className="mt-7 grid grid-cols-2 gap-px overflow-hidden rounded-xl bg-line">
          <div className="bg-canvas p-4">
            <dt className="text-sm text-muted-foreground">Meses com dados</dt>
            <dd className="ds-display mt-1 text-2xl font-semibold tabular-nums">
              {ordered.length.toLocaleString("pt-BR")}
            </dd>
          </div>
          <div className="bg-canvas p-4">
            <dt className="text-sm text-muted-foreground">Itens</dt>
            <dd className="ds-display mt-1 text-2xl font-semibold tabular-nums">
              {loadingAnnual
                ? "…"
                : totalItems == null
                  ? "—"
                  : totalItems.toLocaleString("pt-BR")}
            </dd>
          </div>
        </dl>
        <p className="mt-4 text-[15px]">
          O mês de maior valor foi{" "}
          <strong className="font-semibold">{monthLabel(peak.mes)}</strong>,
          com {compactCurrency(peak.valor_total)}.
        </p>
      </div>

      <div className="min-w-0">
        <h3 className="font-sans text-[15px] font-semibold tracking-normal">
          Valor empenhado mês a mês
        </h3>
        <div className="mt-3">
          <ChartAreaInteractive
            data={ordered.map((row) => ({
              month: row.mes,
              value: row.valor_total,
            }))}
          />
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          Aparecem só os meses que a fonte informou. Mês sem registro não é
          tratado como zero.
        </p>
      </div>
    </section>
  );
}

export function ParticipationAnalysis({
  rows,
}: {
  rows: ParticipationRecord[];
}) {
  if (!rows.length) return <EmptyAnalysis />;

  return (
    <section>
      <p className="editorial-label">
        02 / PARTICIPAÇÃO EMPRESARIAL
      </p>

      <h2 className="my-4 text-xl font-medium">
        Quem participa desse mercado?
      </h2>

      <div
        className="size-composition"
        aria-label="Participação por valor contratado"
      >
        {rows.map((row, index) => (
          <div
            key={row.tipo_empresa}
            title={
              row.tipo_empresa +
              ": " +
              percent(row.percentual_financeiro)
            }
            style={{
              width: row.percentual_financeiro + "%",
              background: colors[index % colors.length],
            }}
          />
        ))}
      </div>

      <div className="mt-6 space-y-5">
        {rows.map((row, index) => (
          <div
            key={row.tipo_empresa}
            className="flex flex-wrap items-center justify-between gap-3 border-b pb-5"
          >
            <span className="flex items-center gap-2 text-sm">
              <i
                className="size-2"
                style={{
                  background: colors[index % colors.length],
                }}
              />
              {row.tipo_empresa}
            </span>

            <div className="text-right">
              <strong className="text-2xl font-medium">
                {percent(row.percentual_financeiro)}
              </strong>

              <p className="mt-1 text-xs text-slate-500">
                {currency(row.valor_total)}
              </p>
            </div>
          </div>
        ))}
      </div>

      <p className="mt-6 text-xs leading-6 text-slate-500">
        Classificações e percentuais preservados conforme a
        fonte, sem conversão entre portes.
      </p>
    </section>
  );
}
