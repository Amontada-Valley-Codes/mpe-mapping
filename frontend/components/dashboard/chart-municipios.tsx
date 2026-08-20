"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

import type { Empresa } from "@/types/empresa";

type ChartMunicipiosProps = {
  empresas: Empresa[];
};

export function ChartMunicipios({ empresas }: ChartMunicipiosProps) {
  const dados = Object.entries(
    empresas.reduce<Record<string, number>>((acc, empresa) => {
      acc[empresa.municipio] = (acc[empresa.municipio] ?? 0) + 1;

      return acc;
    }, {}),
  )
    .map(([municipio, total]) => ({
      municipio,
      total,
    }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 5);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">MPEs por município</CardTitle>
      </CardHeader>

      <CardContent>
        <div className="h-75 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={dados}>
              <CartesianGrid vertical={false} strokeDasharray="3 3" />

              <XAxis
                dataKey="municipio"
                tickLine={false}
                axisLine={false}
                fontSize={12}
              />

              <YAxis
                tickLine={false}
                axisLine={false}
                fontSize={12}
                allowDecimals={false}
              />

              <Tooltip
                cursor={{
                  fill: "rgba(148, 163, 184, 0.08)",
                }}
                contentStyle={{
                  borderRadius: "8px",
                  border: "1px solid var(--border)",
                  background: "var(--card)",
                }}
              />

              <Bar
                dataKey="total"
                fill="var(--primary)"
                radius={[6, 6, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
