"use client";
import {
  Pie,
  PieChart,
  Cell,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { ExtendedChart as ChartData } from "../extended-contracts";
const colors = [
  "#2563eb",
  "#0e7490",
  "#64748b",
  "#818cf8",
  "#059669",
  "#d97706",
];
const number = (n: number) =>
  n.toLocaleString("pt-BR", { maximumFractionDigits: 4 });
export function ExtendedChart({ data }: { data: ChartData }) {
  if (!data.series.some((s) => s.points.length))
    return (
      <p className="py-6 text-sm text-slate-500">
        Nenhum dado disponível para este recorte.
      </p>
    );
  // Keep each source trace separate: no joining by labels or filling missing years with zero.
  return (
    <div className="space-y-6">
      {data.title && <p className="text-xs text-slate-500">{data.title}</p>}
      {data.series.map((series, index) => (
        <div key={index} className="min-w-0">
          {data.series.length > 1 && (
            <h3 className="mb-3 text-sm font-medium">{series.name}</h3>
          )}
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              {series.type === "pie" ? (
                <PieChart>
                  <Pie
                    data={series.points}
                    dataKey="value"
                    nameKey="label"
                    innerRadius={48}
                    outerRadius={90}
                  >
                    {series.points.map((p, i) => (
                      <Cell key={i} fill={colors[i % colors.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(v) =>
                      typeof v === "number" ? number(v) : "Não informado"
                    }
                  />
                </PieChart>
              ) : series.type === "scatter" ? (
                <LineChart
                  data={series.points}
                  margin={{ left: 12, right: 18, top: 10, bottom: 15 }}
                >
                  <CartesianGrid vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                  <YAxis
                    width={70}
                    tick={{ fontSize: 10 }}
                    tickFormatter={(n) =>
                      Intl.NumberFormat("pt-BR", {
                        notation: "compact",
                      }).format(n)
                    }
                  />
                  <Tooltip
                    formatter={(v) =>
                      typeof v === "number" ? number(v) : "Não informado"
                    }
                  />
                  <Line
                    type="linear"
                    dataKey="value"
                    name={series.name}
                    stroke={colors[index % colors.length]}
                    strokeWidth={2}
                    connectNulls={false}
                  />
                </LineChart>
              ) : (
                <BarChart
                  data={series.points}
                  margin={{ left: 12, right: 18, top: 10, bottom: 15 }}
                >
                  <CartesianGrid vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                  <YAxis
                    width={70}
                    tick={{ fontSize: 10 }}
                    tickFormatter={(n) =>
                      Intl.NumberFormat("pt-BR", {
                        notation: "compact",
                      }).format(n)
                    }
                  />
                  <Tooltip
                    formatter={(v) =>
                      typeof v === "number" ? number(v) : "Não informado"
                    }
                  />
                  <Bar
                    dataKey="value"
                    name={series.name}
                    fill={colors[index % colors.length]}
                    maxBarSize={42}
                  />
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>
          {(data.xTitle || data.yTitle) && (
            <p className="text-xs text-slate-500">
              {[data.xTitle, data.yTitle].filter(Boolean).join(" · ")}
            </p>
          )}
          <details className="mt-3 border-t border-slate-100 pt-3">
            <summary className="cursor-pointer text-xs font-medium text-blue-700">
              Ver valores da série
            </summary>
            <div className="mt-3 max-h-64 overflow-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr>
                    <th className="p-2">Categoria / período</th>
                    <th className="p-2">Valor informado</th>
                  </tr>
                </thead>
                <tbody>
                  {series.points.map((p, i) => (
                    <tr key={i} className="border-t border-slate-100">
                      <td className="p-2">{p.label}</td>
                      <td className="p-2 tabular-nums">
                        {p.value === null ? "Não informado" : number(p.value)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </div>
      ))}
    </div>
  );
}
