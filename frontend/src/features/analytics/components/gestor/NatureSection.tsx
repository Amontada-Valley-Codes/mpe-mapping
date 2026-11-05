"use client";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { currency } from "@/shared/config/product";
import { codigoDe, isElemento } from "../../natureza";
import { ScopeNote } from "../ScopeNote";
import type { PublicFilters } from "../../public-contracts";
import { periodLabel } from "../../public-contracts";
import {
  inPeriod,
  int,
  money,
  natureHelp,
  natureName,
  pct,
} from "../../gestor-contracts";
import { useGestorQuery } from "../../hooks/useGestorData";
import { Lead, Loadable, Meter, Panel } from "./ui";
import { FuncaoPanel } from "./MaisPaineis";

export function NatureSection({ filters }: { filters: PublicFilters }) {
  const nature = useGestorQuery("nature", filters);
  const rows = [...(nature.data ?? [])].sort(
    (a, b) => b.valor_total - a.valor_total,
  );
  const top = rows[0];
  const period = periodLabel(filters);
  // Só os elementos de compras que aparecem na lista abrem a evolução.
  const clickable = rows.filter((r) => isElemento(codigoDe(r))).length;

  return (
    <>
      {top && (
        <Lead>
          {inPeriod(filters).replace(/^./, (c) => c.toUpperCase())},{" "}
          {natureName(top).toLowerCase()} somaram{" "}
          <strong className="text-ink">{money(top.valor_total)}</strong>,{" "}
          {pct(top.percentual_total)} do valor.
          {rows[1] &&
            ` Em seguida vêm ${natureName(rows[1]).toLowerCase()} (${pct(rows[1].percentual_total)})${rows[2] ? ` e ${natureName(rows[2]).toLowerCase()} (${pct(rows[2].percentual_total)})` : ""}.`}
        </Lead>
      )}

      <Panel
        id="t-natureza"
        title={
          filters.municipality
            ? "Com o que o município gasta"
            : "Com o que as prefeituras gastam"
        }
        description="Ordenado pelo maior gasto · a barra vai de 0% a 100% do valor"
      >
        <Loadable
          query={nature}
          label="a natureza das despesas"
          isEmpty={(d) => d.length === 0}
          height="h-72"
        >
          {() => (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] border-collapse text-left text-[15px]">
                <caption className="sr-only">
                  Valor pago por natureza da despesa em {period}
                </caption>
                <thead>
                  <tr className="border-b border-line text-sm text-muted-foreground">
                    <th scope="col" className="py-3 pr-4 font-semibold">Natureza da despesa</th>
                    <th scope="col" className="w-[30%] py-3 pr-4 font-semibold">% do total</th>
                    <th scope="col" className="py-3 text-right font-semibold">Valor total</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, i) => (
                    <tr key={String(row.codigo_natureza ?? i)} className="border-b border-line-soft align-top last:border-0">
                      <td className="py-4 pr-4">
                        {isElemento(codigoDe(row)) ? (
                          <Link
                            href={`/gestor/natureza/${codigoDe(row)}`}
                            className="inline-flex items-center gap-1 font-semibold text-[#0b5cd5] hover:underline"
                          >
                            {natureName(row)}
                            <ChevronRight size={16} aria-hidden />
                          </Link>
                        ) : (
                          <p className="font-semibold">{natureName(row)}</p>
                        )}
                        {natureHelp(row.codigo_natureza) && (
                          <p className="mt-0.5 text-sm text-muted-foreground">
                            {natureHelp(row.codigo_natureza)}
                          </p>
                        )}
                        {row.quantidade_empenhos != null && (
                          <p className="mt-0.5 text-sm text-muted-foreground">
                            {int(row.quantidade_empenhos)}{" "}
                            {row.quantidade_empenhos === 1 ? "empenho" : "empenhos"}
                          </p>
                        )}
                      </td>
                      <td className="py-4 pr-4">
                        <div className="flex items-center gap-3">
                          <div className="min-w-0 flex-1">
                            <Meter value={row.percentual_total} color={i === 0 ? "#001e2d" : "#1677ff"} />
                          </div>
                          <span className="w-14 text-right font-semibold tabular-nums">
                            {pct(row.percentual_total)}
                          </span>
                        </div>
                      </td>
                      <td className="py-4 text-right font-bold whitespace-nowrap tabular-nums" title={currency(row.valor_total)}>
                        {money(row.valor_total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Loadable>
        {clickable > 0 && (
        <p className="mt-5 border-t border-line pt-4 text-sm text-muted-foreground">
          {clickable === 1
            ? "Clique no elemento de compras destacado para ver a evolução ano a ano."
            : `Clique em um dos ${clickable} elementos de compras destacados para ver a evolução ano a ano.`}
        </p>
        )}
        <ScopeNote className="mt-1.5" />
      </Panel>
      <FuncaoPanel filters={filters} />
    </>
  );
}
