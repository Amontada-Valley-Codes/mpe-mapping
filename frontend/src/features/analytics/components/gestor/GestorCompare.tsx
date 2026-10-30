"use client";
import { X } from "lucide-react";
import { currency } from "@/shared/config/product";
import type { GestorAccess } from "@/features/billing/gestor-access";
import { sizeMeta, sizeUnknown } from "../../sizes";
import {
  localShare,
  inPeriod,
  int,
  money,
  pct,
  sizeShares,
} from "../../gestor-contracts";
import { useGestorQueriesFor } from "../../hooks/useGestorData";
import { useGestorFilters } from "../GestorFiltersContext";
import { MunicipalitySelect } from "../MunicipalitySelect";
import { DataCoverageNote } from "../DataCoverageNote";
import { GestorExport } from "./GestorExport";
import { toCsv } from "../../gestor-csv";
import { periodLabel } from "../../public-contracts";
import { GestorFilterBar, useMunicipalities } from "./GestorFilterBar";
import { useState } from "react";
import { Lead, Meter, NumberTable, Panel, TableToggle } from "./ui";

const MAX = 4;

type Row = {
  label: string;
  help: string;
  /** Valor numérico de cada município (null = sem dado). */
  values: (number | null)[];
  format: (v: number) => string;
  /** Marca o maior da linha quando faz sentido comparar. */
  highlight?: boolean;
};

export function GestorCompare({ access }: { access: GestorAccess }) {
  const { filters, setFilters, selection, setSelection } = useGestorFilters();
  const [rankTable, setRankTable] = useState(false);
  const municipalities = useMunicipalities();
  const list = municipalities.data?.data.elements ?? [];
  const names = new Map(
    list.map((m) => [m.codigo_municipio, m.nome_municipio]),
  );
  const codes = selection.municipalities.slice(0, MAX);
  const name = (code: string) => names.get(code) ?? code;
  const period = {
    municipality: "",
    startYear: filters.startYear,
    endYear: filters.endYear,
  };

  const values = useGestorQueriesFor("values", codes, period);
  const companies = useGestorQueriesFor("companies", codes, period);
  const average = useGestorQueriesFor("average", codes, period);
  const origin = useGestorQueriesFor("originKinds", codes, period);

  const setCodes = (next: string[]) =>
    setSelection({ mode: "comparison", municipalities: next });

  const ready = codes.length >= 2;
  const pending =
    values.some((q) => q.isPending) || companies.some((q) => q.isPending);
  // Município sem dados no período volta como erro da fonte: vira "sem dado"
  // na linha dele; só mostramos erro geral se nenhum município carregar.
  const failed = values.length > 0 && values.every((q) => q.isError);
  const missing = codes.filter((_, i) => values[i]?.isError);

  const shares = codes.map((_, i) =>
    sizeShares(values[i]?.data ?? [], companies[i]?.data),
  );
  const get = (i: number, label: string) =>
    shares[i]?.find((s) => s.label === label);
  const avg = (i: number, label: string) =>
    average[i]?.data?.find((r) => r.label === label)?.value ?? null;
  // LOCAL pelo código IBGE (serviço de dados), como no KPI de MPEs locais.
  const local = (i: number) => {
    const rows = origin[i]?.data;
    return rows ? localShare(rows) : null;
  };
  const hasData = (i: number) => (values[i]?.data?.length ?? 0) > 0;
  // Menos da metade do valor com porte conhecido: a divisão por porte não
  // diz nada (mesma regra da Visão geral). Vira "sem dado", nunca "ME 0%".
  const sizeKnown = (i: number) => hasData(i) && !sizeUnknown(values[i]?.data);
  const unknownSize = codes.filter((_, i) => hasData(i) && !sizeKnown(i));

  const rows: Row[] = [
    {
      label: "Valor pago",
      help: "Soma de todos os portes no período.",
      values: codes.map((_, i) =>
        hasData(i) ? shares[i].reduce((s, r) => s + r.value, 0) : null,
      ),
      format: money,
      highlight: true,
    },
    ...(["ME", "EPP", "DEMAIS"] as const).map((label) => ({
      label: `% do valor para ${label === "ME" ? "microempresas" : label === "EPP" ? "pequeno porte" : "demais empresas"}`,
      help: `Parte do valor pago que foi para ${label === "ME" ? "microempresas (ME)" : label === "EPP" ? "empresas de pequeno porte (EPP)" : "as demais empresas"}.`,
      values: codes.map((_, i) =>
        sizeKnown(i) ? (get(i, label)?.share ?? 0) : null,
      ),
      format: pct,
      highlight: true,
    })),
    {
      label: "Valor para microempresas",
      help: "Quanto as ME receberam, em reais.",
      values: codes.map((_, i) =>
        sizeKnown(i) ? (get(i, "ME")?.value ?? 0) : null,
      ),
      format: money,
      highlight: true,
    },
    {
      label: "Valor para pequeno porte",
      help: "Quanto as EPP receberam, em reais.",
      values: codes.map((_, i) =>
        sizeKnown(i) ? (get(i, "EPP")?.value ?? 0) : null,
      ),
      format: money,
      highlight: true,
    },
    {
      label: "Microempresas vencedoras",
      help: "Quantas ME receberam pagamentos.",
      values: codes.map((_, i) => get(i, "ME")?.companies ?? null),
      format: int,
      highlight: true,
    },
    {
      label: "Empresas de pequeno porte vencedoras",
      help: "Quantas EPP receberam pagamentos.",
      values: codes.map((_, i) => get(i, "EPP")?.companies ?? null),
      format: int,
      highlight: true,
    },
    {
      label: "Valor médio por microempresa",
      help: "Valor das ME dividido pelo número de ME.",
      values: codes.map((_, i) => avg(i, "ME")),
      format: money,
      highlight: true,
    },
    {
      label: "Valor médio por empresa de pequeno porte",
      help: "Valor das EPP dividido pelo número de EPP.",
      values: codes.map((_, i) => avg(i, "EPP")),
      format: money,
      highlight: true,
    },
    {
      label: "% do valor que ficou no município",
      help: "Valor pago a fornecedores da própria cidade.",
      values: codes.map((_, i) => local(i)),
      format: pct,
      highlight: true,
    },
  ];

  // Frase-resumo: quem destina mais e menos às microempresas.
  const meShares = codes
    .map((code, i) => ({
      code,
      v: sizeKnown(i) ? (get(i, "ME")?.share ?? 0) : null,
    }))
    .filter((x): x is { code: string; v: number } => x.v !== null)
    .sort((a, b) => b.v - a.v);
  const top = meShares[0];
  const bottom = meShares[meShares.length - 1];

  return (
    <div className="grid gap-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <h1 className="text-[28px] leading-tight font-extrabold tracking-[-0.02em] md:text-[30px]">
          Comparar municípios
        </h1>
        {ready && (
          <div className="no-print flex flex-wrap items-start gap-2">
            <GestorExport
              key={JSON.stringify(codes) + JSON.stringify(filters)}
              access={access}
              build={() => ({
                ok: true,
                filename: `atlas-comparacao-${periodLabel(filters)
                  .toLowerCase()
                  .replace(/[^a-z0-9]+/g, "-")}.csv`,
                csv: toCsv(
                  "Comparar municípios",
                  [
                    ["Municípios", codes.map(name).join(", ")],
                    ["Período", periodLabel(filters)],
                  ],
                  [
                    {
                      title: "Indicadores lado a lado",
                      head: ["Indicador", "Explicação", ...codes.map(name)],
                      rows: rows.map((r) => [r.label, r.help, ...r.values]),
                    },
                  ],
                ),
              })}
            />
          </div>
        )}
      </header>

      <GestorFilterBar
        filters={filters}
        onChange={setFilters}
        showMunicipality={false}
      />

      {ready && top && bottom && top.code !== bottom.code ? (
        <Lead>
          {inPeriod(filters).replace(/^./, (c) => c.toUpperCase())},{" "}
          {name(top.code)} destinou a maior parte do valor a microempresas (
          {pct(top.v)}); {name(bottom.code)}, a menor ({pct(bottom.v)}).
        </Lead>
      ) : (
        <Lead>Coloque de 2 a 4 municípios lado a lado, no mesmo período.</Lead>
      )}
      {unknownSize.length > 0 && (
        <p
          role="note"
          className="-mt-2 max-w-[760px] rounded-xl bg-[#fff4e5] px-4 py-3 text-[15px] text-[#5c3a00]"
        >
          Em {unknownSize.map(name).join(", ")}, o porte das empresas ainda
          está em consulta para a maior parte do valor. A divisão por porte
          aparece como “sem dado” até a consulta terminar.
        </p>
      )}

      <Panel
        id="t-lista"
        title={`Municípios na comparação (${codes.length} de ${MAX})`}
      >
        <ul className="flex flex-wrap gap-2" aria-label="Municípios escolhidos">
          {codes.map((code, i) => (
            <li
              key={code}
              className="inline-flex min-h-11 items-center gap-1 rounded-full border border-line bg-[#f6f9fb] pr-1 pl-4 text-[15px] font-semibold"
            >
              {name(code)}
              {i === 0 && (
                <span className="ml-1 rounded-full bg-tint px-2 py-0.5 text-sm text-[#0b4fb3]">
                  seu município
                </span>
              )}
              <button
                type="button"
                aria-label={`Tirar ${name(code)} da comparação`}
                onClick={() => setCodes(codes.filter((c) => c !== code))}
                className="grid size-11 place-items-center rounded-full hover:bg-white"
              >
                <X size={18} aria-hidden />
              </button>
            </li>
          ))}
        </ul>
        <div className="max-w-md">
          <MunicipalitySelect
            key={codes.join(",")}
            municipalities={list}
            value=""
            excluded={codes}
            disabled={municipalities.isPending || codes.length >= MAX}
            searchDisabled={municipalities.isPending}
            label={
              codes.length >= MAX
                ? "Limite de 4 municípios atingido"
                : "Adicionar município"
            }
            placeholder="Nome do município"
            onChange={(code) => {
              if (code && !codes.includes(code) && codes.length < MAX)
                setCodes([...codes, code]);
            }}
          />
        </div>
        <DataCoverageNote municipalities={list} />
      </Panel>

      {!ready ? (
        <p
          role="status"
          className="rounded-2xl border border-dashed border-[#c9d5e0] bg-white p-6 text-[15px] text-muted-foreground"
        >
          Escolha pelo menos{" "}
          {codes.length === 0 ? "2 municípios" : "mais 1 município"} para ver a
          comparação.
        </p>
      ) : pending ? (
        <div
          role="status"
          aria-label="Carregando comparação"
          className="h-72 animate-pulse rounded-2xl bg-white"
        />
      ) : failed ? (
        <div
          role="alert"
          className="rounded-2xl border border-line bg-white p-6 text-[15px]"
        >
          <p className="font-semibold">
            Não foi possível carregar a comparação.
          </p>
          <p className="mt-1 text-muted-foreground">
            A fonte de dados está temporariamente indisponível.
          </p>
          <button
            type="button"
            className="ds-btn ds-btn-outline mt-4"
            onClick={() => values.forEach((q) => void q.refetch())}
          >
            Tentar novamente
          </button>
        </div>
      ) : (
        <>
          {missing.length > 0 && (
            <p
              role="status"
              className="rounded-xl bg-tint px-4 py-3 text-[15px]"
            >
              Sem dados {inPeriod(filters)} para {missing.map(name).join(", ")}.
              Esse município aparece como “sem dado” na comparação.
            </p>
          )}
          <Panel
            id="t-quem"
            title="Quem destina mais a cada porte?"
            description={`% do valor pago ${inPeriod(filters)} · a barra vai de 0% a 100%`}
            action={
              <TableToggle
                table={rankTable}
                onChange={setRankTable}
                controls="c-quem"
              />
            }
          >
            <div id="c-quem">
              {rankTable ? (
                <NumberTable
                  caption={`Parte do valor de cada porte por município ${inPeriod(filters)}`}
                  head={["Município", "ME", "EPP", "Demais"]}
                  rows={codes.map((code, i) => ({
                    key: code,
                    cells: [
                      name(code),
                      ...(["ME", "EPP", "DEMAIS"] as const).map((l) =>
                        sizeKnown(i) ? pct(get(i, l)?.share ?? 0) : "sem dado",
                      ),
                    ],
                  }))}
                />
              ) : (
                <div className="grid gap-6 lg:grid-cols-3">
                  {(["ME", "EPP", "DEMAIS"] as const).map((label) => {
                    const meta = sizeMeta(label);
                    const ranked = codes
                      .map((code, i) => ({
                        code,
                        v: sizeKnown(i) ? (get(i, label)?.share ?? 0) : null,
                      }))
                      .sort((a, b) => (b.v ?? -1) - (a.v ?? -1));
                    return (
                      <section
                        key={label}
                        aria-label={meta.label}
                        className="flex flex-col gap-3"
                      >
                        <h3 className="flex items-center gap-2 text-[17px] font-bold">
                          <span
                            aria-hidden
                            className="size-3.5 rounded-[4px]"
                            style={{ backgroundColor: meta.color }}
                          />
                          {meta.label}
                        </h3>
                        <ol className="flex flex-col gap-3">
                          {ranked.map((r, pos) => (
                            <li
                              key={r.code}
                              className="grid grid-cols-[28px_minmax(0,1fr)] gap-x-2"
                            >
                              <span className="text-[15px] font-bold text-muted-foreground">
                                {pos + 1}º
                              </span>
                              <div className="flex min-w-0 flex-col gap-1">
                                <p className="flex justify-between gap-2 text-[15px]">
                                  <span className="truncate">
                                    {name(r.code)}
                                  </span>
                                  <strong className="tabular-nums">
                                    {r.v == null ? "sem dado" : pct(r.v)}
                                  </strong>
                                </p>
                                <Meter value={r.v ?? 0} color={meta.color} />
                              </div>
                            </li>
                          ))}
                        </ol>
                      </section>
                    );
                  })}
                </div>
              )}
            </div>
          </Panel>

          <Panel
            id="t-lado"
            title="Indicadores lado a lado"
            description={
              <>
                Mesmo período para todos. A marca{" "}
                <strong className="text-ink">▲ maior</strong> indica o maior
                número da linha.
              </>
            }
          >
            <ul className="flex flex-col divide-y divide-[#eef2f6] md:hidden">
              {rows.map((row) => {
                const nums = row.values.filter((v): v is number => v !== null);
                const max = nums.length > 1 ? Math.max(...nums) : null;
                const unique =
                  max !== null && nums.filter((v) => v === max).length === 1;
                return (
                  <li key={row.label} className="py-4 first:pt-0">
                    <p className="font-semibold">{row.label}</p>
                    <p className="text-sm text-muted-foreground">{row.help}</p>
                    <dl className="mt-2 flex flex-col gap-1.5">
                      {row.values.map((v, i) => {
                        const isMax = row.highlight && unique && v === max;
                        return (
                          <div
                            key={codes[i]}
                            className="flex justify-between gap-3 text-[15px]"
                          >
                            <dt>{name(codes[i])}</dt>
                            <dd
                              className={`tabular-nums ${isMax ? "font-bold" : ""}`}
                            >
                              {v == null ? "sem dado" : row.format(v)}
                              {isMax && (
                                <span className="ml-1.5 text-sm font-semibold text-[#106b3a]">
                                  ▲ maior
                                </span>
                              )}
                            </dd>
                          </div>
                        );
                      })}
                    </dl>
                  </li>
                );
              })}
            </ul>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[640px] border-collapse text-left text-[15px]">
                <caption className="sr-only">
                  Indicadores dos municípios {inPeriod(filters)}
                </caption>
                <thead>
                  <tr className="border-b border-line">
                    <th
                      scope="col"
                      className="w-[34%] py-3 pr-4 text-sm font-semibold text-muted-foreground"
                    >
                      Indicador
                    </th>
                    {codes.map((code) => (
                      <th
                        key={code}
                        scope="col"
                        className="py-3 pr-4 text-right font-bold"
                      >
                        {name(code)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => {
                    const nums = row.values.filter(
                      (v): v is number => v !== null,
                    );
                    const max = nums.length > 1 ? Math.max(...nums) : null;
                    const unique =
                      max !== null &&
                      nums.filter((v) => v === max).length === 1;
                    return (
                      <tr
                        key={row.label}
                        className="border-b border-[#eef2f6] align-top last:border-0"
                      >
                        <th
                          scope="row"
                          className="py-3.5 pr-4 text-left font-normal"
                        >
                          <span className="block font-semibold">
                            {row.label}
                          </span>
                          <span className="block text-sm text-muted-foreground">
                            {row.help}
                          </span>
                        </th>
                        {row.values.map((v, i) => {
                          const isMax = row.highlight && unique && v === max;
                          return (
                            <td
                              key={codes[i]}
                              className="py-3.5 pr-4 text-right tabular-nums"
                              title={
                                v != null && row.format === money
                                  ? currency(v)
                                  : undefined
                              }
                            >
                              {v == null ? (
                                <span className="text-muted-foreground">
                                  sem dado
                                </span>
                              ) : (
                                <span
                                  className={isMax ? "font-bold" : undefined}
                                >
                                  {row.format(v)}
                                </span>
                              )}
                              {isMax && (
                                <span className="mt-0.5 block text-sm font-semibold text-[#106b3a]">
                                  ▲ maior
                                </span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Panel>
        </>
      )}

      <p className="text-sm text-muted-foreground">
        Fonte: despesas pagas municipais (TCE-CE), organizadas pelo Atlas.
        ME e EPP aparecem sempre separados.
      </p>
    </div>
  );
}
