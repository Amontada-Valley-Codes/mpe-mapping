"use client";
import { useState } from "react";
import { useGestorFilters } from "../GestorFiltersContext";
import { currency } from "@/shared/config/product";
import type { PublicFilters } from "../../public-contracts";
import { sizeMeta, sizeUnknown, sortSizes } from "../../sizes";
import { KPIS_EM_DESTAQUE } from "../../execucao-contracts";
import { SizeUnknownNote } from "../SizeUnknownNote";
import { KpiCards } from "./KpiCards";
import {
  groupOrigin,
  inPeriod,
  int,
  money,
  natureName,
  pct,
  sizeShares,
  yearLabel,
  yearsBetween,
  type SizeShare,
} from "../../gestor-contracts";
import {
  useAvailableYears,
  useGestorQuery,
  useValuesByYear,
} from "../../hooks/useGestorData";
import {
  Kpi,
  KpiSkeleton,
  Lead,
  Loadable,
  Meter,
  MoreLink,
  Panel,
  Swatch,
} from "./ui";

const share = (rows: SizeShare[], label: string) =>
  rows.find((r) => r.label === label)?.share ?? 0;

function Glossary() {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button
        type="button"
        aria-label="O que são ME e EPP?"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="grid size-11 place-items-center rounded-full border border-[#c9d5e0] bg-white text-[15px] font-bold text-muted-foreground hover:bg-canvas"
      >
        ?
      </button>
      {open && (
        <div
          role="note"
          className="absolute top-[calc(100%+8px)] right-0 z-10 w-[min(340px,80vw)] rounded-xl bg-ink p-4 text-[15px] leading-normal text-[#e6edf3] shadow-[0_16px_40px_-12px_rgba(0,30,45,0.4)] sm:right-auto sm:left-0"
        >
          <strong className="text-white">Microempresa (ME)</strong> fatura até
          R$ 360 mil por ano.{" "}
          <strong className="text-white">Empresa de pequeno porte (EPP)</strong>{" "}
          fatura até R$ 4,8 milhões por ano.
        </div>
      )}
    </div>
  );
}

/**
 * Ano a ano, sempre dentro do período escolhido no filtro. Com um ano só,
 * oferece ampliar o período em vez de mostrar anos que o filtro não pediu.
 */
function YearByYear({
  filters,
  onRange,
}: {
  filters: PublicFilters;
  onRange: (start: number, end: number) => void;
}) {
  const municipality = filters.municipality;
  const available = useAvailableYears(municipality);
  const withData = (available.data ?? [])
    .filter((r) => (r.valor_total ?? 0) > 0)
    .map((r) => r.ano);
  const years =
    filters.startYear === undefined
      ? withData
      : yearsBetween(filters.startYear, filters.endYear).filter((y) =>
          withData.includes(y),
        );
  const byYear = useValuesByYear(municipality, years, years.length > 1);
  if (available.isPending || byYear.some((q) => q.isPending))
    return (
      <div
        role="status"
        aria-label="Carregando ano a ano"
        className="h-64 animate-pulse rounded-xl bg-canvas"
      />
    );
  if (years.length < 2) {
    const start = withData[0];
    const end = withData[withData.length - 1];
    return (
      <div className="flex h-full flex-col gap-5">
        <CompaniesVsValue filters={filters} />
        <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-[#eef2f6] pt-4 text-[15px] text-muted-foreground">
          <span>
            {years.length === 1
              ? `Você está vendo só ${years[0]}.`
              : "Período sem dados."}{" "}
            Para comparar anos, inclua mais anos no filtro.
          </span>
          {withData.length > 1 && (
            <button
              type="button"
              className="inline-flex min-h-11 items-center font-semibold text-ink underline underline-offset-4 hover:no-underline"
              onClick={() => onRange(start, end)}
            >
              Ver {start} a {end}
            </button>
          )}
        </div>
      </div>
    );
  }
  if (byYear.some((q) => q.isError || !q.data))
    return (
      <p
        role="alert"
        className="rounded-xl bg-canvas p-5 text-[15px] text-muted-foreground"
      >
        Não foi possível carregar a comparação entre anos.
      </p>
    );
  // Ano em que menos da metade do valor tem porte conhecido: as participações
  // não dizem nada (a mesma regra da divisão por porte acima). Fica de fora.
  const unknownYears = years.filter((_, i) => sizeUnknown(byYear[i].data));
  const rows = years
    .map((year, i) => ({ year, shares: sizeShares(byYear[i].data ?? []) }))
    .filter((r) => !unknownYears.includes(r.year));
  if (rows.length < 2)
    return (
      <p
        role="note"
        className="rounded-xl bg-canvas p-5 text-[15px] text-muted-foreground"
      >
        Não dá para comparar os anos: em{" "}
        {unknownYears.join(", ")} o porte das empresas ainda está em consulta
        para a maior parte do valor.
      </p>
    );
  const first = rows[0];
  const last = rows[rows.length - 1];
  const portes = ["ME", "EPP", "DEMAIS"];
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h3 className="text-[17px] font-bold text-[#22394a]">
          {years.length === 2 ? `${years[0]} x ${years[1]}` : "Ano a ano"}
        </h3>
        <p className="text-[15px] text-muted-foreground">
          % do valor de cada porte em cada ano do período escolhido
        </p>
      </div>
      <ul className="flex flex-col gap-4">
        {portes.map((label) => {
          const meta = sizeMeta(label);
          return (
            <li key={label} className="flex flex-col gap-1.5">
              <p className="flex items-center gap-2 text-[15px] font-bold">
                <Swatch color={meta.color} />
                {meta.label}
              </p>
              <div className="grid grid-cols-[112px_minmax(0,1fr)_60px] items-center gap-x-2.5 gap-y-1.5 text-sm">
                {rows.map((r, i) => (
                  <div key={r.year} className="contents">
                    <span className="text-muted-foreground">
                      {yearLabel(r.year)}
                    </span>
                    <Meter
                      value={share(r.shares, label)}
                      color={meta.color}
                      height="h-3.5"
                      faded={i < rows.length - 1}
                    />
                    <strong className="text-right tabular-nums">
                      {pct(share(r.shares, label))}
                    </strong>
                  </div>
                ))}
              </div>
            </li>
          );
        })}
      </ul>
      {unknownYears.length > 0 && (
        <p role="note" className="text-sm text-muted-foreground">
          {unknownYears.join(", ")} {unknownYears.length === 1 ? "ficou" : "ficaram"}{" "}
          de fora: o porte das empresas ainda está em consulta para a maior
          parte do valor.
        </p>
      )}
      <p className="border-t border-[#eef2f6] pt-3 text-[15px] text-[#22394a]">
        Microempresas{" "}
        {verb(share(first.shares, "ME"), share(last.shares, "ME"))}{" "}
        <strong>{pct(share(first.shares, "ME"))}</strong> para{" "}
        <strong>{pct(share(last.shares, "ME"))}</strong> do valor; pequeno
        porte, de <strong>{pct(share(first.shares, "EPP"))}</strong> para{" "}
        <strong>{pct(share(last.shares, "EPP"))}</strong>.
      </p>
    </div>
  );
}
/**
 * Quantas empresas cada porte tem e quanto do valor recebe. Mostra a
 * diferença entre ser muitas empresas e ficar com pouco dinheiro.
 */
function CompaniesVsValue({ filters }: { filters: PublicFilters }) {
  const values = useGestorQuery("values", filters);
  const companies = useGestorQuery("companies", filters);
  if (values.isPending || companies.isPending)
    return (
      <div
        role="status"
        aria-label="Carregando empresas e valor"
        className="h-64 animate-pulse rounded-xl bg-canvas"
      />
    );
  if (!values.data?.length || !companies.data?.length) return null;
  // As duas barras usam a mesma base: só empresas com porte informado. A
  // fonte junta todos os fornecedores sem porte como "1"; ficam de fora.
  const valueShares = sizeShares(
    sortSizes(values.data.filter((r) => r.label !== "NÃO INFORMADO")),
  );
  const known = companies.data.filter((r) => r.label !== "NÃO INFORMADO");
  const totalCompanies = known.reduce((t, r) => t + r.value, 0);
  const rows = (["ME", "EPP", "DEMAIS"] as const).map((label) => ({
    label,
    companies: totalCompanies
      ? ((known.find((r) => r.label === label)?.value ?? 0) / totalCompanies) *
        100
      : 0,
    value: valueShares.find((r) => r.label === label)?.share ?? 0,
  }));
  const me = rows[0];
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h3 className="text-[17px] font-bold text-[#22394a]">
          Empresas x valor
        </h3>
        <p className="text-[15px] text-muted-foreground">
          % das empresas vencedoras e % do valor de cada porte, entre as
          empresas com porte informado
        </p>
      </div>
      <ul
        aria-hidden
        className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground"
      >
        <li className="flex items-center gap-2">
          <span className="inline-block h-2.5 w-5 rounded-sm bg-[#9aa9b8] opacity-55" />
          % das empresas
        </li>
        <li className="flex items-center gap-2">
          <span className="inline-block h-2.5 w-5 rounded-sm bg-[#4a6072]" />%
          do valor
        </li>
      </ul>
      <ul className="flex flex-col gap-4">
        {rows.map((r) => {
          const meta = sizeMeta(r.label);
          return (
            <li key={r.label} className="flex flex-col gap-1.5">
              <p className="flex items-center gap-2 text-[15px] font-bold">
                <Swatch color={meta.color} />
                {meta.label}
              </p>
              <div className="grid grid-cols-[112px_minmax(0,1fr)_60px] items-center gap-x-2.5 gap-y-1.5 text-sm">
                <span className="text-muted-foreground">das empresas</span>
                <Meter
                  value={r.companies}
                  color={meta.color}
                  height="h-3.5"
                  faded
                />
                <strong className="text-right tabular-nums">
                  {pct(r.companies)}
                </strong>
                <span className="text-muted-foreground">do valor</span>
                <Meter value={r.value} color={meta.color} height="h-3.5" />
                <strong className="text-right tabular-nums">
                  {pct(r.value)}
                </strong>
              </div>
            </li>
          );
        })}
      </ul>
      <p className="text-[15px] text-[#22394a]">
        Microempresas são <strong>{pct(me.companies)}</strong> das empresas
        vencedoras {me.value < me.companies ? "mas" : "e"} ficaram com{" "}
        <strong>{pct(me.value)}</strong> do valor.
      </p>
    </div>
  );
}

const verb = (a: number, b: number) =>
  b > a ? "passaram de" : b < a ? "caíram de" : "ficaram em";

export function OverviewSection({
  filters,
  scopeName,
  scopeReady = true,
  onCompare,
}: {
  filters: PublicFilters;
  scopeName: string;
  scopeReady?: boolean;
  onCompare: () => void;
}) {
  const scoped = !!filters.municipality;
  const own = scoped && scopeReady ? scopeName : undefined;
  // "da prefeitura" só com um município escolhido; com todos, "das prefeituras".
  const payer = scoped ? (own ? `de ${own}` : "do município") : "das prefeituras";
  const { setFilters } = useGestorFilters();
  const values = useGestorQuery("values", filters);
  const companies = useGestorQuery("companies", filters);
  const annual = useGestorQuery("annual", filters);
  const average = useGestorQuery("average", filters);
  const origin = useGestorQuery("originKinds", filters);
  const nature = useGestorQuery("nature", filters);
  const shares = sortSizes(values.data ?? []).length
    ? sizeShares(sortSizes(values.data ?? []), companies.data)
    : [];
  const total = shares.reduce((s, r) => s + r.value, 0);
  const unknown = sizeUnknown(values.data);

  return (
    <>
      {shares.length > 0 && unknown && (
        <Lead>
          Pagamentos {payer} {inPeriod(filters)}: {money(total)}. A divisão
          por porte das empresas aparece quando a consulta ao cadastro terminar.
        </Lead>
      )}
      {shares.length > 0 && !unknown && (
        <Lead>
          Pagamentos {payer} {inPeriod(filters)}. Demais empresas ficaram com{" "}
          {pct(share(shares, "DEMAIS"))} do valor; microempresas, com{" "}
          {pct(share(shares, "ME"))}, e pequeno porte, com{" "}
          {pct(share(shares, "EPP"))}.
        </Lead>
      )}

      <KpiCards
        filters={filters}
        chaves={KPIS_EM_DESTAQUE}
        label="Indicadores principais"
      />

      <section
        aria-labelledby="t-dinheiro"
        className="grid items-stretch gap-x-12 gap-y-8 rounded-2xl border border-line bg-white p-5 md:p-8 lg:grid-cols-2"
      >
        <div className="flex min-w-0 flex-col gap-4">
          <div className="flex items-center gap-2">
            <h2 id="t-dinheiro" className="text-[22px] font-extrabold">
              Para quem foi o dinheiro?
            </h2>
            <Glossary />
          </div>
          <p className="-mt-2 text-[15px] text-muted-foreground">
            Valor pago por porte da empresa fornecedora
            {total > 0 && ` · ${money(total)} ${inPeriod(filters)}`}
          </p>
          <Loadable
            query={values}
            label="o valor por porte"
            isEmpty={(rows) => rows.length === 0}
            height="h-72"
          >
            {() =>
              unknown ? (
                <SizeUnknownNote rows={values.data} />
              ) : (
              <>
                <div
                  role="img"
                  aria-label={shares
                    .map((r) => `${sizeMeta(r.label).label} ${pct(r.share)}`)
                    .join(", ")}
                  className="flex h-10 gap-[3px] overflow-hidden rounded-lg"
                >
                  {shares.map((r) => (
                    <div
                      key={r.label}
                      style={{
                        width: `${r.share}%`,
                        minWidth: r.share > 0 ? 4 : 0,
                        backgroundColor: sizeMeta(r.label).color,
                      }}
                    />
                  ))}
                </div>
                <ul className="grid gap-3 sm:grid-cols-2">
                  {shares.map((r) => {
                    const meta = sizeMeta(r.label);
                    return (
                      <li
                        key={r.label}
                        className="flex gap-3 rounded-xl bg-[#f6f9fb] p-4"
                      >
                        <span
                          aria-hidden
                          className="mt-1 size-3.5 shrink-0 rounded-[4px]"
                          style={{ backgroundColor: meta.color }}
                        />
                        <div className="min-w-0">
                          <p className="text-[15px] font-semibold text-[#22394a]">
                            {meta.label}
                          </p>
                          <p className="text-[26px] leading-tight font-extrabold tracking-[-0.02em] tabular-nums">
                            {pct(r.share)}
                          </p>
                          <p
                            className="text-sm text-muted-foreground tabular-nums"
                            title={currency(r.value)}
                          >
                            {money(r.value)}
                            {r.companies != null &&
                              r.label !== "NÃO INFORMADO" &&
                              ` · ${int(r.companies)} ${r.companies === 1 ? "empresa" : "empresas"}`}
                          </p>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </>
              )
            }
          </Loadable>
        </div>
        <YearByYear
          filters={filters}
          onRange={(startYear, endYear) =>
            setFilters({ ...filters, startYear, endYear })
          }
        />
      </section>

      <section
        aria-label="Outros indicadores"
        className="grid gap-4 md:grid-cols-3"
      >
        {annual.isPending ? (
          <KpiSkeleton label="valor pago" />
        ) : (
          <Kpi
            label="Valor pago"
            value={
              annual.data
                ? money(
                    annual.data.reduce((s, r) => s + (r.valor_total ?? 0), 0),
                  )
                : "—"
            }
            note={
              annual.data
                ? `${pct(
                    (annual.data.reduce((s, r) => s + (r.valor_mpe ?? 0), 0) /
                      Math.max(
                        annual.data.reduce((s, r) => s + (r.valor_total ?? 0), 0),
                        1,
                      )) *
                      100,
                  )} foi para MPEs`
                : "Não foi possível carregar."
            }
          />
        )}
        {companies.isPending ? (
          <KpiSkeleton label="empresas fornecedoras" />
        ) : (
          <Kpi
            label="Empresas fornecedoras"
            value={
              companies.data
                ? int(
                    companies.data
                      .filter((r) => r.label !== "NÃO INFORMADO")
                      .reduce((s, r) => s + r.value, 0),
                  )
                : "—"
            }
            note={
              companies.data
                ? sortSizes(companies.data)
                    .filter((r) => r.label !== "NÃO INFORMADO")
                    .map(
                      (r) =>
                        `${int(r.value)} ${r.label === "DEMAIS" ? "demais" : r.label}`,
                    )
                    .join(" · ") +
                  (companies.data.some((r) => r.label === "NÃO INFORMADO")
                    ? " · sem contar as de porte não informado"
                    : "")
                : "Não foi possível carregar."
            }
          />
        )}
        {average.isPending ? (
          <KpiSkeleton label="valor médio por empresa" />
        ) : (
          <Kpi
            label="Valor médio por microempresa"
            value={(() => {
              const me = average.data?.find((r) => r.label === "ME");
              return me ? money(me.value) : "—";
            })()}
            note={
              average.data
                ? "Por empresa: " +
                  sortSizes(average.data)
                    .filter((r) => r.label !== "ME")
                    .map(
                      (r) =>
                        `${r.label === "DEMAIS" ? "demais" : r.label} ${money(r.value)}`,
                    )
                    .join(" · ")
                : "Não foi possível carregar."
            }
          />
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel
          id="t-cidade"
          title={
            filters.municipality
              ? "Quanto ficou na cidade?"
              : "Quanto ficou no Ceará?"
          }
          description={
            scoped
              ? `% do que ${own ?? "o município"} pagou, pelo local do fornecedor`
              : "% do que as prefeituras pagaram, pelo local do fornecedor"
          }
        >
          <Loadable
            query={origin}
            label="a origem dos fornecedores"
            isEmpty={(rows) => rows.length === 0}
          >
            {(rows) => (
              <ul className="flex flex-col gap-3.5">
                {groupOrigin(rows, own, scoped).map((g) => (
                  <li key={g.key} className="flex flex-col gap-1.5">
                    <p className="flex justify-between gap-3 text-[15px]">
                      <span>{g.label}</span>
                      <strong className="tabular-nums">{pct(g.share)}</strong>
                    </p>
                    <Meter value={g.share} color={g.color} />
                  </li>
                ))}
              </ul>
            )}
          </Loadable>
          <MoreLink href="/gestor/origem">Ver origem dos fornecedores</MoreLink>
        </Panel>

        <Panel
          id="t-despesa"
          title="Em que tipo de despesa?"
          description="Os três maiores gastos por natureza da despesa"
        >
          <Loadable
            query={nature}
            label="a natureza das despesas"
            isEmpty={(rows) => rows.length === 0}
          >
            {(rows) => (
              <ol className="flex flex-col divide-y divide-[#eef2f6]">
                {[...rows]
                  .sort((a, b) => b.valor_total - a.valor_total)
                  .slice(0, 3)
                  .map((row, i) => (
                    <li
                      key={String(row.codigo_natureza ?? i)}
                      className="flex items-baseline gap-4 py-3 first:pt-0"
                    >
                      <span className="w-6 shrink-0 text-[15px] font-bold text-muted-foreground">
                        {i + 1}º
                      </span>
                      <span className="min-w-0 flex-1 text-[15px]">
                        {natureName(row)}
                      </span>
                      <span className="text-right text-[15px] font-bold tabular-nums">
                        {money(row.valor_total)}
                        <span className="block text-sm font-normal text-muted-foreground">
                          {pct(row.percentual_total)}
                        </span>
                      </span>
                    </li>
                  ))}
              </ol>
            )}
          </Loadable>
          <MoreLink href="/gestor/natureza">Ver natureza das despesas</MoreLink>
        </Panel>
      </div>

      <section
        aria-labelledby="t-comparar"
        className="no-print flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-ink px-6 py-6 text-white md:px-8"
      >
        <div>
          <h2 id="t-comparar" className="text-xl font-bold">
            {filters.municipality
              ? `Como ${own ?? "o município"} se compara?`
              : "Compare municípios"}
          </h2>
          <p className="mt-1 text-[15px] text-[#c9dbe8]">
            Coloque até 4 municípios lado a lado, no mesmo período.
          </p>
        </div>
        <button
          type="button"
          onClick={onCompare}
          className="inline-flex min-h-11 items-center rounded-[10px] bg-white px-5 text-[15px] font-bold text-ink hover:bg-[#e6edf3]"
        >
          Comparar municípios
        </button>
      </section>
    </>
  );
}
