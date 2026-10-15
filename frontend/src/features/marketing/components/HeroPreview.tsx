"use client";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { DotGrid } from "@/shared/components/DotGrid";
import { usePublicAnalytics } from "@/features/analytics/hooks/usePublicAnalytics";
import {
  compactCurrency,
  mpeShare,
  percent,
  sizeMeta,
  sortSizes,
  toHundred,
} from "@/features/analytics/sizes";

const FILTERS = { municipality: "", startYear: 2025, endYear: 2025 };

/** Prévia ao vivo do painel público, com os dados de todos os municípios em 2025. */
export function HeroPreview() {
  const { companies, values, expense } = usePublicAnalytics(FILTERS, true, true);
  const rows = sortSizes(companies.data ?? []);
  const dots = toHundred(rows);
  const share = mpeShare(companies.data);
  const valueShare = mpeShare(values.data);
  const ready = share !== null;

  return (
    <div className="rounded-2xl bg-white p-5 text-ink shadow-[0_24px_60px_-16px_rgb(0_0_0/0.6)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold">Todos os municípios, 2025</p>
        <span className="ds-tag ds-tag-teal">Dados abertos</span>
      </div>

      <div className="mt-4 grid grid-cols-[104px_1fr] items-center gap-4">
        <DotGrid
          className={companies.isPending ? "animate-pulse" : undefined}
          label={
            ready
              ? `De cada 100 empresas vencedoras, ${Math.round(share)} são micro ou pequenas.`
              : "Proporção de empresas por porte"
          }
          segments={rows.map((row, index) => ({
            color: sizeMeta(row.label).color,
            count: dots[index],
          }))}
        />
        <div>
          {ready ? (
            <p className="ds-display text-lg leading-[1.2] font-semibold">
              {Math.round(share)} de cada 100 empresas que venceram licitações
              são micro ou pequenas.
            </p>
          ) : (
            <p className="ds-display text-lg leading-[1.2] font-semibold">
              {companies.isPending
                ? "Buscando os números mais recentes…"
                : "Veja quantas empresas vencedoras são micro ou pequenas."}
            </p>
          )}
          <ul className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-sm text-muted-foreground">
            {rows.map((row) => (
              <li key={row.label} className="flex items-center gap-1.5">
                <span
                  className="size-2.5 rounded-full"
                  style={{ backgroundColor: sizeMeta(row.label).color }}
                />
                {sizeMeta(row.label).short}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-xl bg-line">
        <div className="bg-canvas px-4 py-3">
          <dt className="text-sm text-muted-foreground">Valor empenhado</dt>
          <dd className="ds-display mt-0.5 text-xl font-semibold tabular-nums">
            {expense.data != null ? compactCurrency(expense.data) : "—"}
          </dd>
        </div>
        <div className="bg-canvas px-4 py-3">
          <dt className="text-sm text-muted-foreground">
            Do valor fica com elas
          </dt>
          <dd className="ds-display mt-0.5 text-xl font-semibold tabular-nums">
            {valueShare !== null ? percent(valueShare) : "—"}
          </dd>
        </div>
      </dl>

      <Link
        href="/poder-publico"
        className="mt-3 inline-flex min-h-11 items-center gap-2 text-[15px] font-semibold text-primary hover:underline"
      >
        Escolher um município e ver mais
        <ArrowRight size={16} aria-hidden />
      </Link>
    </div>
  );
}
