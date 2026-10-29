"use client";
import Link from "next/link";
import { useQueries, useQuery } from "@tanstack/react-query";
import { ChevronLeft, Info } from "lucide-react";
import { currency } from "@/shared/config/product";
import type { ApiResult } from "../../api/live";
import { getGestorNature } from "../../api/gestor";
import { getPublicYears } from "../../api/public";
import { int, money, natureHelp, pct, yearLabel } from "../../gestor-contracts";
import {
  nomeElemento,
  serieDoElemento,
  type CodigoElemento,
} from "../../natureza";
import { useGestorFilters } from "../GestorFiltersContext";
import { ScopeNote } from "../ScopeNote";
import { GestorFilterBar } from "./GestorFilterBar";
import { Lead, Loadable, Meter, Panel } from "./ui";

async function unwrap<T>(result: Promise<ApiResult<T>>) {
  const value = await result;
  if (!value.ok) throw new Error(value.message);
  return value.data;
}

const options = {
  staleTime: 120_000,
  retry: false,
  refetchOnWindowFocus: false,
} as const;

/**
 * Um elemento de despesa ano a ano. A fonte só filtra por município e ano,
 * então fornecedores, porte e licitações do elemento ainda não dá para abrir.
 */
export function NatureDetail({ codigo }: { codigo: CodigoElemento }) {
  const { filters, setFilters } = useGestorFilters();
  const nome = nomeElemento(codigo) ?? codigo;
  const years = useQuery({
    ...options,
    queryKey: ["atlas-public", "years", filters.municipality],
    queryFn: () => unwrap(getPublicYears(filters.municipality)),
  });
  const anos = (years.data ?? [])
    .filter((r) => (r.valor_total ?? 0) > 0)
    .map((r) => r.ano);
  const porAno = useQueries({
    queries: anos.map((ano) => {
      const f = { ...filters, startYear: ano, endYear: ano };
      return {
        ...options,
        queryKey: ["atlas-gestor", "nature", f],
        queryFn: () => unwrap(getGestorNature(f)),
      };
    }),
  });
  const failed = porAno.find((q) => q.isError);
  const serie = {
    isPending: years.isPending || porAno.some((q) => q.isPending),
    isError: years.isError || !!failed,
    error: years.error ?? failed?.error ?? null,
    data: serieDoElemento(
      anos.map((ano, i) => ({ ano, rows: porAno[i]?.data ?? [] })),
      codigo,
    ),
    refetch: () => {
      void years.refetch();
      porAno.forEach((q) => void q.refetch());
    },
  };
  const max = Math.max(0, ...serie.data.map((p) => p.valor));
  const ultimo = serie.data.at(-1);

  return (
    <div className="flex flex-col gap-6">
      <nav aria-label="Caminho" className="text-sm">
        <Link
          href="/gestor/natureza"
          className="inline-flex items-center gap-1 font-semibold text-[#0b5cd5] hover:underline"
        >
          <ChevronLeft size={16} aria-hidden /> Natureza das despesas
        </Link>
      </nav>
      <header className="flex flex-col gap-1.5">
        <p className="text-sm font-semibold text-muted-foreground">
          Elemento {codigo}
        </p>
        <h1 className="text-[clamp(26px,3vw,34px)] leading-tight font-extrabold tracking-[-0.02em]">
          {nome}
        </h1>
        {natureHelp(codigo) && (
          <p className="text-[17px] text-muted-foreground">
            {natureHelp(codigo)}
          </p>
        )}
      </header>

      <GestorFilterBar filters={filters} onChange={setFilters} />

      {!serie.isPending && ultimo && (
        <Lead>
          Em {yearLabel(ultimo.ano)}, {nome.toLowerCase()} somaram{" "}
          <strong className="text-ink">{money(ultimo.valor)}</strong>,{" "}
          {pct(ultimo.percentual)} do gasto com compras*.
        </Lead>
      )}

      <Panel
        id="t-elemento"
        title="Ano a ano"
        description="Valor empenhado no elemento e a parte dele no gasto com compras* de cada ano"
      >
        <Loadable
          query={serie}
          label="o elemento ano a ano"
          isEmpty={(d) => d.length === 0}
          height="h-56"
        >
          {(pontos) => (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] border-collapse text-left text-[15px]">
                <caption className="sr-only">
                  {nome}: valor empenhado por ano
                </caption>
                <thead>
                  <tr className="border-b border-line text-sm text-muted-foreground">
                    <th scope="col" className="py-3 pr-4 font-semibold">Ano</th>
                    <th scope="col" className="w-[40%] py-3 pr-4 font-semibold">Valor</th>
                    <th scope="col" className="py-3 pr-4 text-right font-semibold">% das compras*</th>
                    <th scope="col" className="py-3 text-right font-semibold">Licitações</th>
                  </tr>
                </thead>
                <tbody>
                  {pontos.map((p) => (
                    <tr key={p.ano} className="border-b border-[#eef2f6] last:border-0">
                      <th scope="row" className="py-3.5 pr-4 font-semibold">
                        {yearLabel(p.ano)}
                      </th>
                      <td className="py-3.5 pr-4">
                        <div className="flex items-center gap-3">
                          <div className="min-w-0 flex-1">
                            <Meter
                              value={max > 0 ? (p.valor / max) * 100 : 0}
                              color="#1677ff"
                            />
                          </div>
                          <span
                            className="w-20 text-right font-bold whitespace-nowrap tabular-nums"
                            title={currency(p.valor)}
                          >
                            {money(p.valor)}
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 pr-4 text-right tabular-nums">
                        {pct(p.percentual)}
                      </td>
                      <td className="py-3.5 text-right tabular-nums">
                        {int(p.licitacoes)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Loadable>
        <ScopeNote className="mt-5 border-t border-line pt-4" />
      </Panel>

      <aside className="flex gap-3 rounded-xl bg-tint p-5 text-[15px]">
        <Info size={20} aria-hidden className="mt-0.5 shrink-0 text-[#0b5cd5]" />
        <p>
          Quem são os fornecedores, o porte deles e a lista de licitações deste
          elemento ainda não estão disponíveis: a base de dados só separa por
          município e ano. Quando ela trouxer o filtro por elemento, esses
          blocos entram aqui.
        </p>
      </aside>
    </div>
  );
}
