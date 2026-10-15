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
import { GRID, axisTick, monthLabel, tooltipStyle } from "../chart-theme";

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
      ? allRows.slice(0, 8)
      : allRows;
  const truncate = (s: string) => (s.length > 22 ? s.slice(0, 20) + "…" : s);
  const axes = (
    <>
      <CartesianGrid vertical={false} stroke={GRID} />
      <XAxis
        dataKey="category"
        tick={axisTick}
        tickLine={false}
        axisLine={{ stroke: GRID }}
        tickFormatter={(v) =>
          truncate(monthLabel(names.get(String(v)) ?? String(v)))
        }
      />
      <YAxis
        width={62}
        tick={axisTick}
        tickLine={false}
        axisLine={false}
        tickFormatter={(v) =>
          Intl.NumberFormat("pt-BR", { notation: "compact" }).format(v) +
          (metric.unit === "%" ? "%" : "")
        }
      />
      <Tooltip
        labelFormatter={(v) => monthLabel(names.get(String(v)) ?? String(v))}
        contentStyle={tooltipStyle}
        cursor={{ fill: "#f4f7fa" }}
        formatter={(v) =>
          formatComparison(typeof v === "number" ? v : null, metric.unit)
        }
      />
      <Legend
        iconType="circle"
        iconSize={10}
        wrapperStyle={{ fontSize: 14, paddingTop: 12, color: "#001e2d" }}
        formatter={(value) => <span style={{ color: "#001e2d" }}>{value}</span>}
      />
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
                  dot={{ r: 4, strokeWidth: 0, fill: comparisonColors[i] }}
                  isAnimationActive={false}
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
                  maxBarSize={36}
                  radius={[4, 4, 0, 0]}
                  isAnimationActive={false}
                />
              ))}
            </BarChart>
          )}
        </ResponsiveContainer>
      </div>
      {allRows.length > rows.length && (
        <p className="mt-2 text-sm text-muted-foreground">
          O gráfico mostra as 8 primeiras categorias. Todas estão na tabela e
          na planilha.
        </p>
      )}
    </div>
  );
}
