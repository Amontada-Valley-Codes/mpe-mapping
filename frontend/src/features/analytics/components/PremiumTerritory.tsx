"use client";
import { useState } from "react";
import { Search } from "lucide-react";
import { currency } from "@/shared/config/product";
import type { TerritoryRecord } from "../contracts";
import { compactCurrency } from "../sizes";
import { EmptyAnalysis } from "./LiveSummary";

const normalize = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLocaleLowerCase("pt-BR")
    .trim();

/** Ranking dos municípios por valor empenhado, com busca pelo nome. */
export function PremiumTerritory({
  rows,
  names,
}: {
  rows: TerritoryRecord[];
  names: Map<string, string>;
}) {
  const [expanded, setExpanded] = useState(false);
  const [search, setSearch] = useState("");
  if (!rows.length) return <EmptyAnalysis />;
  const ranked = [...rows]
    .sort((a, b) => b.valor_total - a.valor_total)
    .map((row, index) => ({
      ...row,
      rank: index + 1,
      name: names.get(row.codigo_municipio) ?? row.codigo_municipio,
    }));
  const max = ranked[0].valor_total || 1;
  const term = normalize(search);
  const matches = term
    ? ranked.filter((row) => normalize(row.name).includes(term))
    : ranked;
  const visible = expanded || term ? matches : matches.slice(0, 10);
  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <p className="max-w-xl text-[15px] text-muted-foreground">
          {ranked.length.toLocaleString("pt-BR")} municípios, do maior para o
          menor valor empenhado. A barra compara cada um com o primeiro
          colocado.
        </p>
        <label className="no-print relative block w-full sm:w-72">
          <span className="sr-only">Buscar município no ranking</span>
          <Search
            size={16}
            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar município"
            className="h-11 w-full rounded-[10px] border border-[#a9b8c6] bg-white pr-3 pl-9 text-[15px] outline-none focus:border-primary focus:ring-[3px] focus:ring-primary/20"
          />
        </label>
      </div>
      <div className="mt-5 overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-[15px]">
          <caption className="sr-only">
            Municípios por valor empenhado, itens e licitações
          </caption>
          <thead>
            <tr className="border-b border-line text-sm text-muted-foreground">
              <th className="w-12 py-2.5 font-semibold">#</th>
              <th className="py-2.5 font-semibold">Município</th>
              <th className="w-[34%] py-2.5 font-semibold">
                <span className="sr-only">Proporção</span>
              </th>
              <th className="py-2.5 text-right font-semibold">Valor</th>
              <th className="py-2.5 pl-4 text-right font-semibold">Itens</th>
              <th className="py-2.5 pl-4 text-right font-semibold">
                Licitações
              </th>
            </tr>
          </thead>
          <tbody>
            {visible.map((row) => (
              <tr
                key={row.codigo_municipio}
                className="border-b border-line last:border-0"
              >
                <td className="py-3 text-muted-foreground tabular-nums">
                  {row.rank}
                </td>
                <th scope="row" className="py-3 pr-4 font-semibold">
                  {row.name}
                </th>
                <td className="py-3 pr-4">
                  <div
                    className="h-2.5 rounded-r-[4px] bg-brand"
                    style={{
                      width: `${Math.max(0.6, (row.valor_total / max) * 100)}%`,
                    }}
                  />
                </td>
                <td
                  className="py-3 text-right font-semibold whitespace-nowrap tabular-nums"
                  title={currency(row.valor_total)}
                >
                  {compactCurrency(row.valor_total)}
                </td>
                <td className="py-3 pl-4 text-right tabular-nums">
                  {row.quantidade_itens.toLocaleString("pt-BR")}
                </td>
                <td className="py-3 pl-4 text-right tabular-nums">
                  {row.quantidade_licitacoes.toLocaleString("pt-BR")}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {term && matches.length === 0 && (
        <p className="mt-4 rounded-xl bg-canvas p-4 text-[15px]">
          Nenhum município com esse nome no ranking deste período.
        </p>
      )}
      {!term && ranked.length > 10 && (
        <button
          type="button"
          className="ds-btn ds-btn-outline no-print mt-5"
          onClick={() => setExpanded(!expanded)}
        >
          {expanded
            ? "Mostrar só os 10 primeiros"
            : `Ver todos os ${ranked.length} municípios`}
        </button>
      )}
      <p className="mt-4 text-sm text-muted-foreground">
        Itens e licitações são contados por município; uma mesma licitação pode
        aparecer em mais de um.
      </p>
    </div>
  );
}
