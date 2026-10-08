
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

  return (
    <section className="analytics-overview">
      <div className="analytics-total">
        <p className="editorial-label">
          01 / DIMENSÃO DO MERCADO
        </p>

        <h2 className="mt-6 text-xl font-medium text-[#082638]">
          Quanto foi contratado?
        </h2>

        {loadingAnnual ? (
          <div
            role="status"
            aria-label="Carregando valor contratado"
            className="mt-5 h-12 w-56 animate-pulse bg-slate-100"
          />
        ) : (
          <p className="mt-5 break-words text-[clamp(32px,3.5vw,52px)] font-medium tracking-tight tabular-nums text-[#082638]">
            {totalValue == null
              ? "Não informado"
              : currency(totalValue)}
          </p>
        )}

        <p className="mt-3 text-xs leading-6 text-slate-500">
          Valor informado pela API · {period ?? year}
        </p>

        <div className="mt-9 flex flex-wrap gap-12">
          <div>
            <p className="text-2xl font-medium tabular-nums text-[#082638]">
              {ordered.length.toLocaleString("pt-BR")}
            </p>

            <p className="mt-2 text-xs text-slate-500">
              meses com dados
            </p>
          </div>

          <div>
            {loadingAnnual ? (
              <div className="h-8 w-20 animate-pulse bg-slate-100" />
            ) : (
              <p className="text-2xl font-medium tabular-nums text-[#082638]">
                {totalItems == null
                  ? "Não informado"
                  : totalItems.toLocaleString("pt-BR")}
              </p>
            )}

            <p className="mt-2 text-xs text-slate-500">
              itens informados
            </p>
          </div>
        </div>
      </div>

      <div className="analytics-evolution">
        <p className="editorial-label">
          DISTRIBUIÇÃO MENSAL · R$
        </p>

        <ChartAreaInteractive
          chartId="liveMonthly"
          data={ordered.map((row) => ({
            month: row.mes,
            value: row.valor_total,
          }))}
        />

        <p className="text-xs leading-6 text-slate-500">
          São exibidos somente os meses retornados pela fonte.
          Períodos ausentes não são tratados como valor zero.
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
