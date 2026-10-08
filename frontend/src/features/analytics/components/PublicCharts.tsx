"use client";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
  PieChart,
  Pie,
} from "recharts";
import type { UseQueryResult } from "@tanstack/react-query";
import { Feedback } from "@/shared/components/Feedback";
import { currency } from "@/shared/config/product";
import type { SizeRecord } from "../public-contracts";
const colors: Record<string, string> = {
  ME: "#2563eb",
  EPP: "#0e7490",
  DEMAIS: "#94a3b8",
  "NÃO INFORMADO": "#cbd5e1",
};
const color = (label: string) => colors[label] ?? "#64748b";
export function PublicChart({
  query,
  kind,
  porte,
}: {
  query: UseQueryResult<SizeRecord[], Error>;
  kind: "value" | "companies";
  porte?: string;
}) {
  const data = (query.data ?? []).filter(
    (row) => porte === undefined || row.label === porte,
  );
  const title =
    (kind === "value" ? "Valor empenhado" : "Empresas") +
    (porte ? " · " + porte : " por porte");
  return (
    <section className="panel min-w-0 p-5" aria-label={title}>
      <h2 className="text-[15px] font-medium">{title}</h2>
      <p className="mt-1 mb-5 text-xs text-slate-500">
        {kind === "value"
          ? "Valor empenhado por porte da empresa"
          : "Empresas vencedoras no recorte selecionado"}
      </p>
      {query.isPending ? (
        <div
          className="h-72 animate-pulse bg-slate-100"
          role="status"
          aria-label={"Carregando " + title}
        />
      ) : query.isError ? (
        <Feedback
          error
          title={"Não foi possível carregar " + title.toLowerCase()}
          description={query.error.message}
          retry={() => void query.refetch()}
        />
      ) : !data.length ? (
        <Feedback
          title="Nenhum dado encontrado para este recorte"
          description="Ajuste o município ou o período nos filtros acima."
        />
      ) : (
        <>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              {kind === "value" || porte ? (
                <BarChart
                  data={data}
                  margin={{ left: 0, right: 8, bottom: 0, top: 12 }}
                >
                  <CartesianGrid vertical={false} stroke="#e2e8f0" />
                  <XAxis
                    dataKey="label"
                    fontSize={10}
                    tickLine={false}
                    axisLine={false}
                    interval={0}
                  />
                  <YAxis
                    width={66}
                    fontSize={10}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) =>
                      Intl.NumberFormat("pt-BR", {
                        notation: "compact",
                        maximumFractionDigits: 1,
                      }).format(v)
                    }
                  />
                  <Tooltip
                    formatter={(v) =>
                      kind === "value"
                        ? currency(Number(v))
                        : Number(v).toLocaleString("pt-BR") + " empresas"
                    }
                    labelStyle={{ color: "#334155" }}
                    contentStyle={{ borderRadius: 2, fontSize: 12 }}
                  />
                  <Bar
                    dataKey="value"
                    name={kind === "value" ? "Valor empenhado" : "Empresas"}
                    maxBarSize={62}
                    isAnimationActive={false}
                  >
                    {data.map((r) => (
                      <Cell key={r.label} fill={color(r.label)} />
                    ))}
                  </Bar>
                </BarChart>
              ) : (
                <PieChart>
                  <Pie
                    data={data}
                    dataKey="value"
                    nameKey="label"
                    innerRadius={62}
                    outerRadius={95}
                    paddingAngle={2}
                    isAnimationActive={false}
                  >
                    {data.map((r) => (
                      <Cell key={r.label} fill={color(r.label)} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(v) =>
                      Number(v).toLocaleString("pt-BR") + " empresas"
                    }
                    contentStyle={{ borderRadius: 2, fontSize: 12 }}
                  />
                </PieChart>
              )}
            </ResponsiveContainer>
          </div>
          <ul
            className="mt-4 grid gap-2 text-xs"
            aria-label={"Dados de " + title.toLowerCase()}
          >
            {data.map((r) => (
              <li
                key={r.label}
                className="flex items-center justify-between gap-3"
              >
                <span className="flex items-center gap-2">
                  <span
                    className="h-2 w-2"
                    style={{ backgroundColor: color(r.label) }}
                  />
                  {r.label}
                </span>
                <span className="font-medium tabular-nums">
                  {kind === "value"
                    ? currency(r.value)
                    : r.value.toLocaleString("pt-BR")}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
