"use client";

import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import type { Empresa } from "@/features/companies/types/empresa";

type ChartPorteProps = {
  empresas: Empresa[];
};

const cores = [
  "var(--chart-1)",
  "var(--chart-2)",
];

export function ChartPorte({
  empresas,
}: ChartPorteProps) {
  const totalME = empresas.filter(
    (empresa) => empresa.porte === "ME",
  ).length;

  const totalEPP = empresas.filter(
    (empresa) => empresa.porte === "EPP",
  ).length;

  const dados = [
    {
      porte: "ME",
      total: totalME,
    },
    {
      porte: "EPP",
      total: totalEPP,
    },
  ];

  const totalEmpresas = empresas.length;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">
          Distribuição por porte
        </CardTitle>
      </CardHeader>

      <CardContent>
        <div className="grid gap-4 md:grid-cols-[1fr_auto]">
          <div className="relative h-75">
            <ResponsiveContainer
              width="100%"
              height="100%"
            >
              <PieChart>
                <Pie
                  data={dados}
                  dataKey="total"
                  nameKey="porte"
                  innerRadius={70}
                  outerRadius={105}
                  paddingAngle={3}
                >
                  {dados.map((item, index) => (
                    <Cell
                      key={item.porte}
                      fill={cores[index]}
                    />
                  ))}
                </Pie>

                <Tooltip
                  formatter={(value) => [
                    `${value}`,
                    "Empresas",
                  ]}
                  contentStyle={{
                    borderRadius: "8px",
                    border: "1px solid var(--border)",
                    background: "var(--card)",
                  }}
                />
              </PieChart>
            </ResponsiveContainer>

            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-2xl font-bold">
                {totalEmpresas}
              </span>

              <span className="text-xs text-muted-foreground">
                Empresas
              </span>
            </div>
          </div>

          <div className="flex flex-col justify-center gap-4">
            {dados.map((item, index) => {
              const percentual =
                totalEmpresas > 0
                  ? Math.round(
                      (item.total / totalEmpresas) * 100,
                    )
                  : 0;

              return (
                <div
                  key={item.porte}
                  className="flex min-w-37.5 items-center justify-between gap-6"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="size-3 rounded-full"
                      style={{
                        backgroundColor: cores[index],
                      }}
                    />

                    <span className="text-sm text-muted-foreground">
                      {item.porte}
                    </span>
                  </div>

                  <div className="text-right">
                    <p className="text-sm font-semibold">
                      {item.total}
                    </p>

                    <p className="text-xs text-muted-foreground">
                      {percentual}%
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}