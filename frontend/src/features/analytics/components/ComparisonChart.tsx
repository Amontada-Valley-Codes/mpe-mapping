"use client";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Legend,
} from "recharts";
import {
  comparisonRows,
  comparisonColors,
  formatComparison,
  type ComparisonResult,
  type ComparisonMetric,
  type ComparisonSection,
} from "../comparison-contracts";

export function ComparisonChart({
  results,
  metric,
  section,
  names,
}: {
  results: ComparisonResult[];
  metric: ComparisonMetric;
  section: ComparisonSection;
  names: Map<string, string>;
}) {
  const allRows = comparisonRows(results, metric.key, section);
  const rows =
    section === "origin" || section === "nature"
      ? [...allRows]
          .sort(
            (a, b) =>
              Math.max(
                ...results.map((r) =>
                  Number(b[r.municipality as keyof typeof b] ?? 0),
                ),
              ) -
              Math.max(
                ...results.map((r) =>
                  Number(a[r.municipality as keyof typeof a] ?? 0),
                ),
              ),
          )
          .slice(0, 8)
      : allRows;
  const truncate = (s: string) => (s.length > 22 ? s.slice(0, 20) + "…" : s);
  const axes = (
    <>
      <CartesianGrid vertical={false} stroke="#e2e8f0" />
      <XAxis
        dataKey="category"
        tick={{ fontSize: 10 }}
        tickFormatter={(v) => truncate(names.get(String(v)) ?? String(v))}
      />
      <YAxis
        width={65}
        tick={{ fontSize: 10 }}
        tickFormatter={(v) =>
          Intl.NumberFormat("pt-BR", { notation: "compact" }).format(v) +
          (metric.unit === "%" ? "%" : "")
        }
      />
      <Tooltip
        labelFormatter={(v) => names.get(String(v)) ?? v}
        formatter={(v) =>
          formatComparison(typeof v === "number" ? v : null, metric.unit)
        }
      />
      <Legend wrapperStyle={{ fontSize: 11, paddingTop: 12 }} />
    </>
  );
  return (
    <div>
      <div className="h-80 min-w-0 w-full">
        <ResponsiveContainer width="100%" height="100%">
          {section === "evolution" ? (
            <LineChart
              data={rows}
              margin={{ top: 10, right: 10, bottom: 15, left: 8 }}
            >
              {axes}
              {results.map((r, i) => (
                <Line
                  key={r.municipality}
                  dataKey={r.municipality}
                  name={names.get(r.municipality) ?? r.municipality}
                  stroke={comparisonColors[i]}
                  strokeWidth={2}
                  type="linear"
                  connectNulls={false}
                />
              ))}
            </LineChart>
          ) : (
            <BarChart
              data={rows}
              margin={{ top: 10, right: 10, bottom: 15, left: 8 }}
            >
              {axes}
              {results.map((r, i) => (
                <Bar
                  key={r.municipality}
                  dataKey={r.municipality}
                  name={names.get(r.municipality) ?? r.municipality}
                  fill={comparisonColors[i]}
                  maxBarSize={44}
                />
              ))}
            </BarChart>
          )}
        </ResponsiveContainer>
      </div>
      {allRows.length > rows.length && (
        <p className="mt-2 text-xs text-slate-500">
          Gráfico com as 8 categorias de maior valor observado para o indicador.
          Todas as categorias estão na tabela e na exportação.
        </p>
      )}
    </div>
  );
}
