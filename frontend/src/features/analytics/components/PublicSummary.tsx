"use client";
import type { UseQueryResult } from "@tanstack/react-query";
import { currency } from "@/shared/config/product";
import type { SizeRecord } from "../public-contracts";
import { compactCurrency, percent } from "../sizes";

type Sizes = UseQueryResult<SizeRecord[], Error>;

const sum = (rows: SizeRecord[], only?: string[]) =>
  rows
    .filter((row) => !only || only.includes(row.label))
    .reduce((total, row) => total + row.value, 0);

function Meter({ value, color }: { value: number; color: string }) {
  return (
    <div className="mt-4 h-2 overflow-hidden rounded-full bg-line" aria-hidden>
      <div
        className="h-full rounded-full"
        style={{ width: `${Math.min(100, value)}%`, backgroundColor: color }}
      />
    </div>
  );
}

function Card({
  title,
  query,
  dark = false,
  children,
}: {
  title: string;
  query: UseQueryResult<unknown, Error>;
  dark?: boolean;
  children: React.ReactNode;
}) {
  return (
    <article
      className={`flex min-w-0 flex-col rounded-2xl p-6 ${
        dark ? "bg-ink text-white" : "border border-line bg-white text-ink"
      }`}
    >
      <h2
        className={`font-sans text-[15px] font-semibold tracking-normal ${dark ? "text-[#c9dbe8]" : "text-muted-foreground"}`}
      >
        {title}
      </h2>
      {query.isPending ? (
        <div
          role="status"
          aria-label={`Carregando ${title}`}
          className={`mt-4 h-20 animate-pulse rounded-lg ${dark ? "bg-white/10" : "bg-canvas"}`}
        />
      ) : query.isError ? (
        <div className="mt-3 text-[15px]">
          <p>Não foi possível carregar este número.</p>
          <button
            type="button"
            className="mt-1 font-semibold underline"
            onClick={() => void query.refetch()}
          >
            Tentar novamente
          </button>
        </div>
      ) : (
        children
      )}
    </article>
  );
}

const big = "ds-display mt-2 text-[40px] leading-none font-semibold tabular-nums";
const empty = "mt-3 text-[15px]";

function sharePercent(rows: SizeRecord[] | undefined, label: string) {
  if (!rows) return null;
  const total = sum(rows);
  return total > 0 ? (sum(rows, [label]) / total) * 100 : null;
}

function companyCount(rows: SizeRecord[] | undefined, label: string) {
  return rows ? sum(rows, [label]) : null;
}

function PorteCard({
  title,
  label,
  color,
  values,
  companies,
}: {
  title: string;
  label: "ME" | "EPP";
  color: string;
  values: Sizes;
  companies: Sizes;
}) {
  const share = sharePercent(values.data, label);
  const count = companyCount(companies.data, label);
  return (
    <Card title={title} query={values}>
      {share === null || !values.data ? (
        <p className={empty}>Sem dados para este recorte.</p>
      ) : (
        <>
          <p className={big}>{percent(share)}</p>
          <Meter value={share} color={color} />
          <p className="mt-3 text-sm text-muted-foreground">
            {compactCurrency(sum(values.data, [label]))} do valor classificado
            por porte
            {count != null && (
              <>
                {" · "}
                {count.toLocaleString("pt-BR")}{" "}
                {count === 1 ? "empresa vencedora" : "empresas vencedoras"}
              </>
            )}
            .
          </p>
        </>
      )}
    </Card>
  );
}

/**
 * Os três números do painel: valor total, Microempresas (ME) e Empresas de
 * Pequeno Porte (EPP). ME e EPP aparecem sempre separados, nunca somados.
 */
export function PublicSummary({
  expense,
  companies,
  values,
  period,
}: {
  expense: UseQueryResult<number | null, Error>;
  companies: Sizes;
  values: Sizes;
  period: string;
}) {
  return (
    <section
      aria-label="Indicadores principais"
      className="grid gap-4 md:grid-cols-3"
    >
      <Card title="Valor total empenhado" query={expense} dark>
        {expense.data == null ? (
          <p className={empty}>Sem dados para este recorte.</p>
        ) : (
          <>
            <p className={big}>{compactCurrency(expense.data)}</p>
            <p className="mt-2 text-sm text-[#c9dbe8] tabular-nums">
              {currency(expense.data)}
            </p>
            <p className="mt-auto pt-4 text-sm text-[#c9dbe8]">
              Despesas empenhadas em {period}.
            </p>
          </>
        )}
      </Card>
      <PorteCard
        title="Microempresas (ME)"
        label="ME"
        color="var(--brand)"
        values={values}
        companies={companies}
      />
      <PorteCard
        title="Empresas de Pequeno Porte (EPP)"
        label="EPP"
        color="var(--teal)"
        values={values}
        companies={companies}
      />
    </section>
  );
}
