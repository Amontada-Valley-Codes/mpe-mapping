"use client";
import {
  Area,
  AreaChart,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { currency } from "@/shared/config/product";
import {
  GRID,
  SERIES,
  axisTick,
  compactNumber,
  monthLabel,
  tooltipStyle,
} from "../chart-theme";
export function ChartAreaInteractive({
  data,
}: {
  data: { month: string; value: number }[];
  chartId?: string;
}) {
  return (
    <ResponsiveContainer
      width="100%"
      height={280}
      minWidth={1}
      initialDimension={{ width: 520, height: 280 }}
    >
      <AreaChart data={data} margin={{ top: 12, right: 12, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke={GRID} />
        <XAxis
          dataKey="month"
          axisLine={{ stroke: GRID }}
          tickLine={false}
          tick={axisTick}
          tickFormatter={monthLabel}
          minTickGap={24}
        />
        <YAxis
          width={60}
          axisLine={false}
          tickLine={false}
          tick={axisTick}
          tickFormatter={compactNumber}
        />
        <Tooltip
          formatter={(v) => currency(Number(v))}
          labelFormatter={(v) => monthLabel(String(v))}
          contentStyle={tooltipStyle}
        />
        <Area
          type="monotone"
          dataKey="value"
          name="Valor empenhado"
          stroke={SERIES[0]}
          strokeWidth={2}
          fill={SERIES[0]}
          fillOpacity={0.1}
          activeDot={{ r: 5, stroke: "#fff", strokeWidth: 2 }}
          isAnimationActive={false}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
