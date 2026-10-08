"use client";
import { useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { currency } from "@/shared/config/product";
import { Button } from "@/shared/ui/button";
import type { TerritoryRecord } from "../contracts";
import { EmptyAnalysis } from "./LiveSummary";
export function PremiumTerritory({
  rows,
  names,
}: {
  rows: TerritoryRecord[];
  names: Map<string, string>;
}) {
  const [expanded, setExpanded] = useState(false);
  if (!rows.length) return <EmptyAnalysis />;
  const sorted = [...rows].sort((a, b) => b.valor_total - a.valor_total);
  const chart = sorted
    .slice(0, 10)
    .map((r) => ({
      ...r,
      name: names.get(r.codigo_municipio) ?? r.codigo_municipio,
    }));
  return (
    <div>
      <p className="mb-5 text-xs text-slate-500">
        As dez localidades com maior valor empenhado no recorte.
      </p>
      <div className="h-80">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={chart}
            layout="vertical"
            margin={{ left: 0, right: 20 }}
          >
            <CartesianGrid horizontal={false} stroke="#e2e8f0" />
            <XAxis
              type="number"
              tickFormatter={(v) =>
                Intl.NumberFormat("pt-BR", { notation: "compact" }).format(v)
              }
              fontSize={10}
            />
            <YAxis
              type="category"
              dataKey="name"
              width={115}
              fontSize={10}
              tickLine={false}
              axisLine={false}
            />
            <Tooltip formatter={(v) => currency(Number(v))} />
            <Bar
              dataKey="valor_total"
              name="Valor empenhado"
              fill="#2563eb"
              maxBarSize={18}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-6 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <caption className="sr-only">Indicadores por município</caption>
          <thead>
            <tr className="border-b text-slate-500">
              <th className="py-3">Município</th>
              <th className="p-3 text-right">Valor empenhado</th>
              <th className="p-3 text-right">Itens</th>
              <th className="p-3 text-right">Licitações</th>
            </tr>
          </thead>
          <tbody>
            {(expanded ? sorted : sorted.slice(0, 10)).map((r) => (
              <tr
                key={r.codigo_municipio}
                className="border-b border-slate-100"
              >
                <th className="py-3 font-medium">
                  {names.get(r.codigo_municipio) ?? r.codigo_municipio}
                </th>
                <td className="p-3 text-right tabular-nums">
                  {currency(r.valor_total)}
                </td>
                <td className="p-3 text-right">
                  {r.quantidade_itens.toLocaleString("pt-BR")}
                </td>
                <td className="p-3 text-right">
                  {r.quantidade_licitacoes.toLocaleString("pt-BR")}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {sorted.length > 10 && (
        <Button
          variant="ghost"
          className="mt-4"
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? "Mostrar menos" : "Ver todos os municípios"}
        </Button>
      )}
      <p className="mt-4 text-xs leading-6 text-slate-500">
        As contagens são informadas por município. Não representam uma contagem
        deduplicada de processos de toda a base.
      </p>
    </div>
  );
}
