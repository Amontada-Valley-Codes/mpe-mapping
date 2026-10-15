"use client";
import type { UseQueryResult } from "@tanstack/react-query";
import { DotGrid } from "@/shared/components/DotGrid";
import { currency } from "@/shared/config/product";
import type { SizeRecord } from "../public-contracts";
import {
  compactCurrency,
  percent,
  sizeMeta,
  sortSizes,
  toHundred,
} from "../sizes";

type Sizes = UseQueryResult<SizeRecord[], Error>;

function Frame({
  title,
  description,
  query,
  children,
}: {
  title: string;
  description: string;
  query: Sizes;
  children: (rows: SizeRecord[]) => React.ReactNode;
}) {
  const rows = sortSizes(query.data ?? []);
  return (
    <section
      aria-label={title}
      className="min-w-0 rounded-2xl border border-line bg-white p-6"
    >
      <h2 className="text-xl font-semibold">{title}</h2>
      <p className="mt-1 text-[15px] text-muted-foreground">{description}</p>
      <div className="mt-6">
        {query.isPending ? (
          <div
            role="status"
            aria-label={`Carregando ${title}`}
            className="h-56 animate-pulse rounded-xl bg-canvas"
          />
        ) : query.isError ? (
          <div role="alert" className="rounded-xl bg-canvas p-5 text-[15px]">
            <p className="font-semibold">Não foi possível carregar o gráfico.</p>
            <p className="mt-1 text-muted-foreground">{query.error.message}</p>
            <button
              type="button"
              className="ds-btn ds-btn-outline mt-4"
              onClick={() => void query.refetch()}
            >
              Tentar novamente
            </button>
          </div>
        ) : rows.length === 0 ? (
          <p className="rounded-xl bg-canvas p-5 text-[15px]">
            Nenhum dado encontrado para este município e ano. Tente outro
            recorte nos filtros acima.
          </p>
        ) : (
          children(rows)
        )}
      </div>
    </section>
  );
}

/** Valor empenhado por porte: barras horizontais com o valor escrito ao lado. */
export function ValueBySize({ query }: { query: Sizes }) {
  return (
    <Frame
      title="Valor empenhado por porte"
      description="Quanto cada porte de empresa recebeu no recorte."
      query={query}
    >
      {(rows) => {
        const max = Math.max(...rows.map((row) => row.value), 1);
        return (
          <ul className="grid gap-5">
            {rows.map((row) => {
              const meta = sizeMeta(row.label);
              return (
                <li key={row.label}>
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                    <span className="text-[15px] font-semibold">
                      {meta.label}
                    </span>
                    <span
                      className="text-[15px] font-semibold tabular-nums"
                      title={currency(row.value)}
                    >
                      {compactCurrency(row.value)}
                    </span>
                  </div>
                  <div className="mt-2 h-3.5">
                    <div
                      className="h-full rounded-r-[4px]"
                      style={{
                        width: `${Math.max(0.6, (row.value / max) * 100)}%`,
                        backgroundColor: meta.color,
                      }}
                    />
                  </div>
                  <p className="mt-1.5 text-sm text-muted-foreground tabular-nums">
                    {currency(row.value)}
                  </p>
                </li>
              );
            })}
          </ul>
        );
      }}
    </Frame>
  );
}

/** Empresas por porte: cem pontos, um para cada 1% das empresas vencedoras. */
export function CompaniesBySize({ query }: { query: Sizes }) {
  return (
    <Frame
      title="Empresas vencedoras por porte"
      description="Cada ponto representa 1% das empresas que venceram licitações."
      query={query}
    >
      {(rows) => {
        const dots = toHundred(rows);
        const total = rows.reduce((sum, row) => sum + row.value, 0);
        return (
          <div className="grid items-center gap-6 sm:grid-cols-[minmax(0,200px)_1fr]">
            <DotGrid
              label={rows
                .map(
                  (row, i) => `${sizeMeta(row.label).label}: ${dots[i]} em 100`,
                )
                .join("; ")}
              segments={rows.map((row, i) => ({
                color: sizeMeta(row.label).color,
                count: dots[i],
              }))}
            />
            <ul className="grid gap-3">
              {rows.map((row) => {
                const meta = sizeMeta(row.label);
                return (
                  <li
                    key={row.label}
                    className="grid grid-cols-[14px_1fr_auto] items-baseline gap-x-2.5"
                  >
                    <span
                      className="size-3 translate-y-px rounded-full"
                      style={{ backgroundColor: meta.color }}
                    />
                    <span className="text-[15px]">{meta.label}</span>
                    <span className="text-[15px] font-semibold tabular-nums">
                      {row.value.toLocaleString("pt-BR")}
                    </span>
                    <span className="col-start-2 text-sm text-muted-foreground tabular-nums">
                      {percent((row.value / total) * 100)} das empresas
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      }}
    </Frame>
  );
}
