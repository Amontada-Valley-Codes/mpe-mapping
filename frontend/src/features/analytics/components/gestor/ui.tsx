"use client";
import Link from "next/link";
import type { ReactNode } from "react";
import type { UseQueryResult } from "@tanstack/react-query";
import {
  ArrowRight,
  ChartColumn,
  SearchX,
  Table2,
  TriangleAlert,
} from "lucide-react";

// Peças visuais comuns às telas do Gestor Público (modelo v2).

export function Panel({
  title,
  description,
  id,
  children,
  className = "",
  action,
}: {
  title: string;
  description?: ReactNode;
  id: string;
  children: ReactNode;
  className?: string;
  action?: ReactNode;
}) {
  return (
    <section
      aria-labelledby={id}
      className={`flex min-w-0 flex-col gap-5 rounded-2xl border border-line bg-white p-5 md:p-7 ${className}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2
            id={id}
            className="text-xl leading-tight font-bold md:text-[22px]"
          >
            {title}
          </h2>
          {description && (
            <p className="mt-1 text-[15px] text-muted-foreground">
              {description}
            </p>
          )}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Os quatro estados de cada bloco de dados: carregando, erro, vazio e com dados. */
export function Loadable<T>({
  query,
  label,
  isEmpty,
  emptyText = "Não há registros para este município e período. Tente um período maior ou outro município.",
  height = "h-40",
  children,
}: {
  query: Pick<
    UseQueryResult<T, Error>,
    "isPending" | "isError" | "error" | "data"
  > & {
    refetch: () => unknown;
  };
  label: string;
  isEmpty?: (data: T) => boolean;
  emptyText?: string;
  height?: string;
  children: (data: T) => ReactNode;
}) {
  if (query.isPending)
    return (
      <div
        role="status"
        aria-label={`Carregando ${label}`}
        className={`${height} animate-pulse rounded-xl bg-canvas`}
      />
    );
  if (query.isError)
    return (
      <div
        role="alert"
        className="flex gap-3 rounded-xl bg-canvas p-5 text-[15px]"
      >
        <TriangleAlert
          size={22}
          aria-hidden
          className="mt-0.5 shrink-0 text-[#a86a00]"
        />
        <div>
          <p className="font-semibold">Não foi possível carregar {label}.</p>
          <p className="mt-1 text-muted-foreground">
            {query.error?.message ??
              "A fonte de dados está temporariamente indisponível."}{" "}
            Os outros blocos da tela continuam funcionando.
          </p>
          <button
            type="button"
            className="ds-btn ds-btn-outline mt-4"
            onClick={() => void query.refetch()}
          >
            Tentar novamente
          </button>
        </div>
      </div>
    );
  const data = query.data as T;
  if (isEmpty?.(data))
    return (
      <div
        role="status"
        className="flex gap-3 rounded-xl bg-canvas p-5 text-[15px]"
      >
        <SearchX
          size={22}
          aria-hidden
          className="mt-0.5 shrink-0 text-muted-foreground"
        />
        <div>
          <p className="font-semibold">Nenhuma compra encontrada</p>
          <p className="mt-1 text-muted-foreground">{emptyText}</p>
        </div>
      </div>
    );
  return <>{children(data)}</>;
}

/** Barra horizontal de 0 a 100%. */
export function Meter({
  value,
  color,
  height = "h-3",
  faded = false,
  label,
}: {
  value: number;
  color: string;
  height?: string;
  faded?: boolean;
  label?: string;
}) {
  return (
    <div
      className={`${height} overflow-hidden rounded-[4px] bg-[#edf2f6]`}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <div
        className="h-full rounded-[4px]"
        style={{
          width: `${Math.max(0, Math.min(100, value))}%`,
          minWidth: value > 0 ? 3 : 0,
          backgroundColor: color,
          opacity: faded ? 0.55 : 1,
        }}
      />
    </div>
  );
}

export function Kpi({
  label,
  value,
  note,
}: {
  label: string;
  value: ReactNode;
  note?: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-xl border border-line bg-white px-5 py-5">
      <p className="text-[15px] font-semibold text-muted-foreground">{label}</p>
      <p className="text-[28px] leading-tight font-extrabold tracking-[-0.02em] tabular-nums">
        {value}
      </p>
      {note && <p className="text-sm text-muted-foreground">{note}</p>}
    </div>
  );
}

export function KpiSkeleton({ label }: { label: string }) {
  return (
    <div
      role="status"
      aria-label={`Carregando ${label}`}
      className="flex h-[124px] animate-pulse flex-col justify-center gap-3 rounded-xl border border-line bg-white p-5"
    >
      <div className="h-3.5 w-2/3 rounded bg-line" />
      <div className="h-7 w-1/3 rounded bg-line" />
    </div>
  );
}

export function MoreLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      className="mt-auto inline-flex min-h-11 items-center gap-2 self-start text-[15px] font-semibold text-ink underline-offset-4 hover:underline"
    >
      {children}
      <ArrowRight size={18} aria-hidden />
    </Link>
  );
}

/** Frase-resumo logo abaixo do título da tela. */
export function Lead({ children }: { children: ReactNode }) {
  return (
    <p className="-mt-2 max-w-[760px] text-[17px] leading-relaxed text-ink-2">
      {children}
    </p>
  );
}

export function Swatch({ color }: { color: string }) {
  return (
    <span
      aria-hidden
      className="inline-block size-3.5 shrink-0 rounded-[4px]"
      style={{ backgroundColor: color }}
    />
  );
}

/** Botão que troca o gráfico pelos mesmos números em tabela, e volta. */
export function TableToggle({
  table,
  onChange,
  controls,
}: {
  table: boolean;
  onChange: (table: boolean) => void;
  /** id do bloco que muda, para leitores de tela. */
  controls: string;
}) {
  const Icon = table ? ChartColumn : Table2;
  return (
    <button
      type="button"
      aria-controls={controls}
      onClick={() => onChange(!table)}
      className="no-print inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg border border-input bg-white px-3.5 text-[15px] font-semibold text-ink hover:border-ink hover:bg-canvas"
    >
      <Icon size={18} aria-hidden />
      {table ? "Ver como gráfico" : "Ver como tabela"}
    </button>
  );
}

/** Tabela simples: primeira coluna é o rótulo da linha; as demais são números. */
export function NumberTable({
  caption,
  head,
  rows,
  hideOnPhone = [],
}: {
  caption: string;
  head: string[];
  rows: { key: string; cells: ReactNode[] }[];
  /** Colunas escondidas em tela estreita (índices). */
  hideOnPhone?: number[];
}) {
  const hide = (i: number) => (hideOnPhone.includes(i) ? " max-sm:hidden" : "");
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left text-[15px] tabular-nums">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-line text-sm text-muted-foreground">
            {head.map((h, i) => (
              <th
                key={h}
                scope="col"
                className={`py-2.5 font-semibold ${i === 0 ? "pr-4" : "px-3 text-right last:pr-0"}${hide(i)}`}
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className="border-b border-line-soft last:border-0">
              {r.cells.map((c, i) =>
                i === 0 ? (
                  <th
                    key={i}
                    scope="row"
                    className="py-2.5 pr-3 text-left font-semibold"
                  >
                    {c}
                  </th>
                ) : (
                  <td
                    key={i}
                    className={`px-2 py-2.5 text-right whitespace-nowrap last:pr-0 sm:px-3${hide(i)}`}
                  >
                    {c}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
