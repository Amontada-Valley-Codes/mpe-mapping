"use client";
import { useState } from "react";
import { currency } from "@/shared/config/product";
import type { PublicFilters } from "../../public-contracts";
import type { MonthlyRecord } from "../../contracts";
import { emptyTrailingMonths } from "../../atualizacao";
import { compactCurrency, sizeMeta, sizeUnknown, sortSizes } from "../../sizes";
import {
  dec1,
  inPeriod,
  money,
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
import { useGestorFilters } from "../GestorFiltersContext";
import {
  Lead,
  Loadable,
  Meter,
  NumberTable,
  Panel,
  Swatch,
  TableToggle,
} from "./ui";
import { LineChart } from "./LineChart";
import { NovosFornecedoresPanel, SazonalidadePanel } from "./MaisPaineis";

const get = (rows: SizeShare[], label: string) =>
  rows.find((r) => r.label === label);
const MONTHS = [
  "jan",
  "fev",
  "mar",
  "abr",
  "mai",
  "jun",
  "jul",
  "ago",
  "set",
  "out",
  "nov",
  "dez",
];
const MONTHS_LONG = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];

function Monthly({
  rows: raw,
  asTable,
}: {
  rows: MonthlyRecord[];
  asTable: boolean;
}) {
  // Meses depois da última carga vêm como 0 da API: aqui voltam a ser "sem dado".
  const rows = emptyTrailingMonths(raw);
  const years = [...new Set(rows.map((r) => Number(r.mes.slice(0, 4))))].sort();
  const [year, setYear] = useState(years[years.length - 1]);
  const current = years.includes(year) ? year : years[years.length - 1];
  const byMonth = MONTHS.map((_, i) =>
    rows.find((r) => r.mes === `${current}-${String(i + 1).padStart(2, "0")}`),
  );
  const values = byMonth.map((r) => r?.valor_total ?? null);
  const max = Math.max(...values.map((v) => v ?? 0), 1);
  const total = values.reduce<number>((s, v) => s + (v ?? 0), 0);
  const top = values.reduce<number>(
    (best, v, i) => ((v ?? -1) > (values[best] ?? -1) ? i : best),
    0,
  );
  const missing = values
    .map((v, i) => (v == null ? i : -1))
    .filter((i) => i >= 0);
  return (
    <div className="flex flex-col gap-5">
      {years.length > 1 && (
        <div role="group" aria-label="Ano" className="flex flex-wrap gap-2">
          {[...years].reverse().map((y) => (
            <button
              key={y}
              type="button"
              aria-pressed={y === current}
              onClick={() => setYear(y)}
              className="min-h-11 rounded-full border border-input px-5 text-[15px] font-semibold aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-white"
            >
              {y}
            </button>
          ))}
        </div>
      )}
      {asTable ? (
        <NumberTable
          caption={`Valor pago por mês em ${current}`}
          head={["Mês", "Valor pago", `% de ${current}`]}
          rows={values.map((v, i) => ({
            key: MONTHS[i],
            cells: [
              MONTHS_LONG[i].replace(/^./, (c) => c.toUpperCase()),
              v == null ? (
                <span className="text-muted-foreground">sem dado</span>
              ) : (
                currency(v)
              ),
              v == null || !total ? "—" : pct((v / total) * 100),
            ],
          }))}
        />
      ) : (
        <ol
          aria-label={`Valor pago por mês em ${current}`}
          className="grid h-64 grid-cols-12 items-end gap-1 sm:gap-2"
        >
          {values.map((v, i) => (
            <li
              key={i}
              className="flex h-full min-w-0 flex-col items-center justify-end gap-1.5"
            >
              <span className="text-sm leading-none font-semibold whitespace-nowrap tabular-nums max-sm:hidden">
                {v == null
                  ? ""
                  : (v / 1e6).toLocaleString("pt-BR", {
                      maximumFractionDigits: 1,
                    })}
              </span>
              <div
                title={
                  v == null
                    ? `${MONTHS_LONG[i]}: sem dado`
                    : `${MONTHS_LONG[i]}: ${currency(v)}`
                }
                className={`w-full rounded-t-[4px] ${v == null ? "border border-dashed border-line-mid" : i === top ? "bg-ink" : "bg-brand"}`}
                style={{
                  height: v == null ? "6px" : `${Math.max(2, (v / max) * 82)}%`,
                }}
              />
              <span className="text-sm text-muted-foreground">{MONTHS[i]}</span>
              <span className="sr-only">
                {v == null ? "sem dado" : currency(v)}
              </span>
            </li>
          ))}
        </ol>
      )}
      {total > 0 && (
        <p className="border-t border-line-soft pt-3 text-[15px] text-ink-2">
          Maior valor em <strong>{MONTHS_LONG[top]}</strong> (
          {money(values[top] ?? 0)}, {pct(((values[top] ?? 0) / total) * 100)}{" "}
          de {current}).
          {missing.length > 0 &&
            ` ${missing
              .map((i) => MONTHS_LONG[i])
              .join(", ")
              .replace(/, ([^,]*)$/, " e $1")
              .replace(/^./, (c) =>
                c.toUpperCase(),
              )} ${missing.length === 1 ? "ainda sem dado" : "ainda sem dados"}.`}
        </p>
      )}
    </div>
  );
}

export function EvolutionSection({ filters }: { filters: PublicFilters }) {
  const { setFilters } = useGestorFilters();
  const [tableYear, setTableYear] = useState(false);
  const [tableShare, setTableShare] = useState(false);
  const [tableMonth, setTableMonth] = useState(false);
  const available = useAvailableYears(filters.municipality);
  const availableYears = (available.data ?? [])
    .filter((r) => (r.valor_total ?? 0) > 0)
    .map((r) => r.ano);
  // A API de dados responde com erro (e não com lista vazia) para ano sem
  // registros; por isso só pedimos os anos que existem para o município.
  const years =
    filters.startYear === undefined
      ? availableYears
      : yearsBetween(filters.startYear, filters.endYear).filter((y) =>
          availableYears.includes(y),
        );
  const byYear = useValuesByYear(
    filters.municipality,
    years,
    !available.isPending && years.length > 0,
  );
  const average = useGestorQuery("average", filters);
  const monthly = useGestorQuery("monthly", filters);

  const pending = available.isPending || byYear.some((q) => q.isPending);
  const failed = byYear.find((q) => q.isError);
  // Ano em que menos da metade do valor tem porte conhecido: as participações
  // de ME e EPP não dizem nada (mesma regra da Visão geral) e ficam de fora.
  const unknownYears = years.filter(
    (_, i) => !byYear[i]?.isPending && sizeUnknown(byYear[i]?.data),
  );
  const rows = years
    .map((year, i) => ({ year, shares: sortSizes(byYear[i]?.data ?? []) }))
    .map((r) => ({ ...r, shares: sizeShares(r.shares) }))
    .filter((r) => r.shares.length > 0 && !unknownYears.includes(r.year));
  const yearsQuery = {
    isPending: pending,
    isError: !!failed,
    error: failed?.error ?? null,
    data: rows,
    refetch: () => Promise.all(byYear.map((q) => q.refetch())),
  };
  const first = rows[0];
  const last = rows[rows.length - 1];
  const span =
    availableYears.length > 1
      ? {
          start: availableYears[0],
          end: availableYears[availableYears.length - 1],
        }
      : null;
  const single = years.length === 1 && span && span.start !== span.end;

  const sentence = (r: (typeof rows)[number]) => {
    const me = get(r.shares, "ME");
    const epp = get(r.shares, "EPP");
    return (
      <>
        microempresas receberam <strong>{money(me?.value ?? 0)}</strong> (
        {pct(me?.share ?? 0)} do valor) e empresas de pequeno porte,{" "}
        <strong>{money(epp?.value ?? 0)}</strong> ({pct(epp?.share ?? 0)})
      </>
    );
  };

  return (
    <>
      {first && (
        <Lead>
          Em {yearLabel(first.year)}, {sentence(first)}.
          {last !== first && (
            <>
              {" "}
              Em {yearLabel(last.year)}, {sentence(last)}.
            </>
          )}
        </Lead>
      )}

      {unknownYears.length > 0 && (
        <p
          role="note"
          className="max-w-[760px] rounded-xl bg-[#fff4e5] px-4 py-3 text-[15px] text-[#5c3a00]"
        >
          {unknownYears.join(", ")}{" "}
          {unknownYears.length === 1 ? "ficou" : "ficaram"} de fora da divisão
          por porte: o porte das empresas ainda está em consulta para a maior
          parte do valor.
        </p>
      )}

      {single && span && (
        <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl bg-tint px-5 py-4 text-[15px]">
          <p>
            Você está vendo só {years[0]}. Para ver a evolução, inclua mais
            anos.
          </p>
          <button
            type="button"
            className="ds-btn ds-btn-outline bg-white"
            onClick={() =>
              setFilters({
                ...filters,
                startYear: span.start,
                endYear: span.end,
              })
            }
          >
            Ver {span.start} a {span.end}
          </button>
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel
          id="t-ano"
          title="Quanto ME e EPP receberam a cada ano?"
          description="Valor para microempresas e para pequeno porte dentro do total do ano"
          action={
            <TableToggle
              table={tableYear}
              onChange={setTableYear}
              controls="c-ano"
            />
          }
        >
          <div id="c-ano" className="flex flex-col gap-5">
            {!tableYear && (
              <ul
                aria-hidden
                className="flex flex-wrap gap-x-5 gap-y-2 text-sm"
              >
                <li className="flex items-center gap-2">
                  <Swatch color={sizeMeta("ME").color} />
                  Microempresas
                </li>
                <li className="flex items-center gap-2">
                  <Swatch color={sizeMeta("EPP").color} />
                  Pequeno porte
                </li>
                <li className="flex items-center gap-2">
                  <Swatch color="#dce5ed" />
                  Resto do valor
                </li>
              </ul>
            )}
            <Loadable
              query={yearsQuery}
              label="o valor por porte de cada ano"
              isEmpty={(d) => d.length === 0}
            >
              {(data) =>
                tableYear ? (
                  <NumberTable
                    caption="Valor para microempresas e pequeno porte em cada ano"
                    head={["Ano", "ME", "EPP", "Total"]}
                    hideOnPhone={[3]}
                    rows={data.map((r) => ({
                      key: String(r.year),
                      cells: [
                        yearLabel(r.year),
                        <span
                          key="me"
                          title={currency(get(r.shares, "ME")?.value ?? 0)}
                        >
                          {compactCurrency(get(r.shares, "ME")?.value ?? 0)}
                        </span>,
                        <span
                          key="epp"
                          title={currency(get(r.shares, "EPP")?.value ?? 0)}
                        >
                          {compactCurrency(get(r.shares, "EPP")?.value ?? 0)}
                        </span>,
                        <span
                          key="total"
                          title={currency(
                            r.shares.reduce((t, x) => t + x.value, 0),
                          )}
                        >
                          {compactCurrency(
                            r.shares.reduce((t, x) => t + x.value, 0),
                          )}
                        </span>,
                      ],
                    }))}
                  />
                ) : (
                  <ul className="flex flex-col gap-5">
                    {data.map((r) => {
                      const me = get(r.shares, "ME");
                      const epp = get(r.shares, "EPP");
                      const total = r.shares.reduce((s, x) => s + x.value, 0);
                      return (
                        <li key={r.year} className="flex flex-col gap-2">
                          <p className="text-[15px] font-bold">
                            {yearLabel(r.year)}
                          </p>
                          <div
                            role="img"
                            aria-label={`${r.year}: microempresas ${pct(me?.share ?? 0)}, pequeno porte ${pct(epp?.share ?? 0)}`}
                            className="flex h-7 overflow-hidden rounded-md bg-[#dce5ed]"
                          >
                            <div
                              style={{
                                width: `${me?.share ?? 0}%`,
                                backgroundColor: sizeMeta("ME").color,
                              }}
                            />
                            <div
                              style={{
                                width: `${epp?.share ?? 0}%`,
                                backgroundColor: sizeMeta("EPP").color,
                              }}
                            />
                          </div>
                          <p className="text-sm text-muted-foreground tabular-nums">
                            ME{" "}
                            <strong className="text-ink">
                              {money(me?.value ?? 0)}
                            </strong>{" "}
                            · EPP{" "}
                            <strong className="text-ink">
                              {money(epp?.value ?? 0)}
                            </strong>{" "}
                            de {money(total)}
                          </p>
                        </li>
                      );
                    })}
                  </ul>
                )
              }
            </Loadable>
          </div>
        </Panel>

        <Panel
          id="t-porte"
          title="Quanto cada porte recebe do total?"
          description="% do valor pago em cada ano"
          action={
            years.length > 1 ? (
              <TableToggle
                table={tableShare}
                onChange={setTableShare}
                controls="c-porte"
              />
            ) : undefined
          }
        >
          <div id="c-porte" className="flex flex-col gap-5">
            <Loadable
              query={yearsQuery}
              label="a participação de cada porte"
              isEmpty={(d) => d.length === 0}
            >
              {(data) => (
                <>
                  {/* Com um ano só não há linha: mostra a tabela. */}
                  {tableShare || data.length < 2 ? (
                    <NumberTable
                      caption="Parte do valor pago de cada porte em cada ano"
                      head={["Ano", "ME", "EPP", "Demais", "Não informado"]}
                      rows={data.map((r) => ({
                        key: String(r.year),
                        cells: [
                          yearLabel(r.year),
                          ...["ME", "EPP", "DEMAIS", "NÃO INFORMADO"].map(
                            (l) => {
                              const v = get(r.shares, l);
                              return v ? pct(v.share) : "—";
                            },
                          ),
                        ],
                      }))}
                    />
                  ) : (
                    <LineChart
                      label={`Parte do valor por ano. Microempresas: ${data
                        .map(
                          (r) =>
                            `${r.year} ${pct(get(r.shares, "ME")?.share ?? 0)}`,
                        )
                        .join(", ")}. Pequeno porte: ${data
                        .map(
                          (r) =>
                            `${r.year} ${pct(get(r.shares, "EPP")?.share ?? 0)}`,
                        )
                        .join(", ")}.`}
                      labels={data.map((r) => String(r.year))}
                      format={pct}
                      tickFormat={(v) => `${Math.round(v)}%`}
                      percent
                      note={
                        data.some((r) => yearLabel(r.year) !== String(r.year))
                          ? `${data[data.length - 1].year} ainda está em andamento: o número pode mudar até o fim do ano.`
                          : undefined
                      }
                      series={[
                        {
                          name: "Microempresas (ME)",
                          color: sizeMeta("ME").color,
                          values: data.map(
                            (r) => get(r.shares, "ME")?.share ?? null,
                          ),
                        },
                        {
                          name: "Pequeno porte (EPP)",
                          color: sizeMeta("EPP").color,
                          values: data.map(
                            (r) => get(r.shares, "EPP")?.share ?? null,
                          ),
                        },
                      ]}
                    />
                  )}
                  {data.length > 1 && (
                    <p className="border-t border-line-soft pt-3 text-[15px] text-ink-2">
                      De {data[0].year} para {data[data.length - 1].year},
                      microempresas{" "}
                      {points(
                        get(data[0].shares, "ME")?.share,
                        get(data[data.length - 1].shares, "ME")?.share,
                      )}{" "}
                      e pequeno porte,{" "}
                      {points(
                        get(data[0].shares, "EPP")?.share,
                        get(data[data.length - 1].shares, "EPP")?.share,
                      )}
                      .
                    </p>
                  )}
                </>
              )}
            </Loadable>
          </div>
        </Panel>
      </div>

      <Panel
        id="t-media"
        title="Quanto cada empresa recebe, em média?"
        description={`Valor médio por empresa fornecedora ${inPeriod(filters)}`}
      >
        <Loadable
          query={average}
          label="o valor médio por empresa"
          isEmpty={(d) => d.length === 0}
        >
          {(data) => {
            const rowsAvg = sortSizes(data);
            const max = Math.max(...rowsAvg.map((r) => r.value), 1);
            const me = rowsAvg.find((r) => r.label === "ME")?.value;
            const epp = rowsAvg.find((r) => r.label === "EPP")?.value;
            const dem = rowsAvg.find((r) => r.label === "DEMAIS")?.value;
            return (
              <>
                <ul className="flex flex-col gap-4">
                  {rowsAvg.map((r) => {
                    const meta = sizeMeta(r.label);
                    return (
                      <li
                        key={r.label}
                        className="grid gap-1.5 sm:grid-cols-[220px_minmax(0,1fr)_110px] sm:items-center sm:gap-4"
                      >
                        <span className="text-[15px] font-semibold">
                          {meta.label}
                        </span>
                        <Meter
                          value={(r.value / max) * 100}
                          color={meta.color}
                          height="h-4"
                        />
                        <strong
                          className="text-[15px] tabular-nums sm:text-right"
                          title={currency(r.value)}
                        >
                          {money(r.value)}
                        </strong>
                      </li>
                    );
                  })}
                </ul>
                {dem && me && epp ? (
                  <p className="border-t border-line-soft pt-3 text-[15px] text-ink-2">
                    Uma empresa dos demais portes recebeu, em média,{" "}
                    <strong>{dec1(dem / me)} vezes</strong> o valor de uma
                    microempresa e <strong>{dec1(dem / epp)} vezes</strong> o de
                    uma empresa de pequeno porte.
                  </p>
                ) : null}
              </>
            );
          }}
        </Loadable>
      </Panel>

      <Panel
        id="t-mes"
        title="Mês a mês"
        description="Valor pago por mês, em R$ milhões. Mês sem dado fica vazio, não vira zero."
        action={
          <TableToggle
            table={tableMonth}
            onChange={setTableMonth}
            controls="c-mes"
          />
        }
      >
        <div id="c-mes">
          <Loadable
            query={monthly}
            label="a evolução mensal"
            isEmpty={(d) => d.length === 0}
            height="h-64"
          >
            {(data) => <Monthly rows={data} asTable={tableMonth} />}
          </Loadable>
        </div>
      </Panel>
      <div className="grid gap-6 xl:grid-cols-2">
        <NovosFornecedoresPanel filters={filters} />
        <SazonalidadePanel filters={filters} />
      </div>
    </>
  );
}

function points(a?: number, b?: number) {
  if (a === undefined || b === undefined) return "sem dado para comparar";
  const d = b - a;
  if (Math.abs(d) < 0.05) return "ficaram estáveis";
  return (
    <>
      {d > 0 ? "ganharam" : "perderam"}{" "}
      <strong>{dec1(Math.abs(d))} pontos</strong>
    </>
  );
}
