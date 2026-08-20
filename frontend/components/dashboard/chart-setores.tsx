"use client";

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

import { setoresDashboardMock } from "@/mocks/dashboard.mock";

const cores = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
];

export function ChartSetores() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">MPEs por setor</CardTitle>
      </CardHeader>

      <CardContent>
        <div className="grid gap-4 md:grid-cols-[1fr_auto]">
          <div className="relative h-75">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={setoresDashboardMock}
                  dataKey="valor"
                  nameKey="setor"
                  innerRadius={70}
                  outerRadius={105}
                  paddingAngle={2}
                >
                  {setoresDashboardMock.map((item, index) => (
                    <Cell key={item.setor} fill={cores[index]} />
                  ))}
                </Pie>

                <Tooltip
                  formatter={(value) => [`${value}%`, "Participação"]}
                  contentStyle={{
                    borderRadius: "8px",
                    border: "1px solid var(--border)",
                    background: "var(--card)",
                  }}
                />
              </PieChart>
            </ResponsiveContainer>

            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-2xl font-bold">1.284</span>

              <span className="text-xs text-muted-foreground">Total</span>
            </div>
          </div>

          <div className="flex flex-col justify-center gap-3">
            {setoresDashboardMock.map((item, index) => (
              <div
                key={item.setor}
                className="flex min-w-37.5 items-center justify-between gap-4 text-sm"
              >
                <div className="flex items-center gap-2">
                  <span
                    className="size-2.5 rounded-full"
                    style={{
                      backgroundColor: cores[index],
                    }}
                  />

                  <span className="text-muted-foreground">{item.setor}</span>
                </div>

                <span className="font-medium">{item.valor}%</span>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
