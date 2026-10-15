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
} from "recharts";
import type { ExtendedChart as ChartData } from "../extended-contracts";
import {
  GRID,
  SERIES,
  axisTick,
  compactNumber,
  isTimeLabel,
  monthLabel,
  tooltipStyle,
} from "../chart-theme";
import { sizeMeta } from "../sizes";
import { BarList } from "./BarList";

// Números grandes aparecem abreviados ("1,1 bi"); o valor exato fica na planilha.
const number = (n: number) =>
  Math.abs(n) >= 1_000_000
    ? Intl.NumberFormat("pt-BR", {
        notation: "compact",
        maximumFractionDigits: 2,
      }).format(n)
    : n.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
const SIZE_LABELS = ["ME", "EPP", "DEMAIS", "NÃO INFORMADO"];
const tip = (v: unknown) =>
  typeof v === "number" ? number(v) : "Não informado";

export function ExtendedChart({ data }: { data: ChartData }) {
  if (!data.series.some((s) => s.points.length))
    return (
      <p className="rounded-xl bg-canvas p-5 text-[15px]">
        Nenhum dado disponível para este município e período.
      </p>
    );
  // Cada série da fonte fica separada: não juntamos rótulos nem preenchemos anos ausentes com zero.
  return (
    <div className="grid gap-7">
      {data.series.map((series, index) => {
        const color = SERIES[index % SERIES.length];
        // Séries no tempo viram gráfico; categorias com nome viram lista de barras.
        const overTime = series.points.every((p) => isTimeLabel(p.label));
        return (
          <div key={index} className="min-w-0">
            {data.series.length > 1 && (
              <h3 className="mb-3 flex items-center gap-2 font-sans text-[15px] font-semibold tracking-normal">
                <span
                  className="size-2.5 rounded-full"
                  style={{ backgroundColor: color }}
                />
                {series.name}
              </h3>
            )}
            {!overTime ? (
              <BarList
                rows={series.points.map((point) =>
                  SIZE_LABELS.includes(point.label)
                    ? {
                        ...point,
                        label: sizeMeta(point.label).label,
                        color: sizeMeta(point.label).color,
                      }
                    : point,
                )}
                format={number}
                color={color}
                noun="itens"
              />
            ) : (
              <>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    {series.type === "scatter" ? (
                      <LineChart
                        data={series.points}
                        margin={{ left: 4, right: 16, top: 10, bottom: 4 }}
                      >
                        <CartesianGrid vertical={false} stroke={GRID} />
                        <XAxis
                          dataKey="label"
                          tick={axisTick}
                          tickLine={false}
                          axisLine={{ stroke: GRID }}
                          tickFormatter={monthLabel}
                          padding={{ left: 16, right: 16 }}
                        />
                        <YAxis
                          width={60}
                          tick={axisTick}
                          tickLine={false}
                          axisLine={false}
                          tickFormatter={compactNumber}
                        />
                        <Tooltip
                          formatter={tip}
                          labelFormatter={(v) => monthLabel(String(v))}
                          contentStyle={tooltipStyle}
                        />
                        <Line
                          type="linear"
                          dataKey="value"
                          name={series.name}
                          stroke={color}
                          strokeWidth={2}
                          dot={{ r: 4, fill: color, strokeWidth: 0 }}
                          connectNulls={false}
                          isAnimationActive={false}
                        />
                      </LineChart>
                    ) : (
                      <BarChart
                        data={series.points}
                        margin={{ left: 4, right: 16, top: 10, bottom: 4 }}
                      >
                        <CartesianGrid vertical={false} stroke={GRID} />
                        <XAxis
                          dataKey="label"
                          tick={axisTick}
                          tickLine={false}
                          axisLine={{ stroke: GRID }}
                          tickFormatter={monthLabel}
                          padding={{ left: 16, right: 16 }}
                        />
                        <YAxis
                          width={60}
                          tick={axisTick}
                          tickLine={false}
                          axisLine={false}
                          tickFormatter={compactNumber}
                        />
                        <Tooltip
                          formatter={tip}
                          labelFormatter={(v) => monthLabel(String(v))}
                          contentStyle={tooltipStyle}
                          cursor={{ fill: "#f4f7fa" }}
                        />
                        <Bar
                          dataKey="value"
                          name={series.name}
                          fill={color}
                          maxBarSize={36}
                          radius={[4, 4, 0, 0]}
                          isAnimationActive={false}
                        />
                      </BarChart>
                    )}
                  </ResponsiveContainer>
                </div>
                {(data.xTitle || data.yTitle) && (
                  <p className="mt-1 text-sm text-muted-foreground">
                    {[data.xTitle, data.yTitle].filter(Boolean).join(" · ")}
                  </p>
                )}
                <details className="mt-3">
                  <summary className="inline-flex min-h-11 cursor-pointer items-center text-[15px] font-semibold text-primary">
                    Ver os números em tabela
                  </summary>
                  <div className="mt-2 max-h-64 overflow-auto rounded-xl border border-line">
                    <table className="w-full text-left text-sm">
                      <thead className="sticky top-0 bg-canvas">
                        <tr>
                          <th className="px-4 py-2.5 font-semibold">Período</th>
                          <th className="px-4 py-2.5 text-right font-semibold">
                            Valor
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {series.points.map((p, i) => (
                          <tr key={i} className="border-t border-line">
                            <td className="px-4 py-2.5">
                              {monthLabel(p.label)}
                            </td>
                            <td className="px-4 py-2.5 text-right tabular-nums">
                              {p.value === null
                                ? "Não informado"
                                : number(p.value)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </details>
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}
