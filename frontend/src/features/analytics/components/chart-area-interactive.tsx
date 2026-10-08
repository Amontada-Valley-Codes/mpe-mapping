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
export function ChartAreaInteractive({
  data,
  chartId = "atlasFill",
}: {
  data: { month: string; value: number }[];
  chartId?: string;
}) {
  return (
    <div className="chart-box">
      <ResponsiveContainer
        width="100%"
        height={290}
        minWidth={1}
        initialDimension={{ width: 520, height: 290 }}
      >
        <AreaChart
          data={data}
          margin={{ top: 25, right: 8, left: 0, bottom: 0 }}
        >
          <defs>
            <linearGradient id={chartId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1677ff" stopOpacity={0.2} />
              <stop offset="100%" stopColor="#1677ff" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid
            vertical={false}
            stroke="#e8edf3"
            strokeDasharray="3 3"
          />
          <XAxis
            dataKey="month"
            axisLine={false}
            tickLine={false}
            tick={{ fontSize: 10, fill: "#8093a3" }}
          />
          <YAxis
            width={64}
            axisLine={false}
            tickLine={false}
            tick={{ fontSize: 9, fill: "#8093a3" }}
            tickFormatter={(v) =>
              Number(v).toLocaleString("pt-BR", {
                notation: "compact",
                maximumFractionDigits: 1,
              })
            }
          />
          <Tooltip
            formatter={(v) => currency(Number(v))}
            contentStyle={{
              fontSize: 12,
              borderRadius: 3,
              border: "1px solid #dce5ee",
            }}
          />
          <Area
            type="monotone"
            dataKey="value"
            name="Valor contratado"
            stroke="#1677ff"
            strokeWidth={2}
            fill={`url(#${chartId})`}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
