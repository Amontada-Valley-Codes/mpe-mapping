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

import type { Empresa } from "@/features/companies/types/empresa";

type ChartValoresSetorProps = {
  empresas: Empresa[];
};

export function ChartValoresSetor({ empresas }: ChartValoresSetorProps) {
  const dados = Object.entries(
    empresas.reduce<Record<string, number>>((acc, empresa) => {
      acc[empresa.setor] = (acc[empresa.setor] ?? 0) + empresa.valorRelacionado;

      return acc;
    }, {}),
  )
    .map(([setor, valor]) => ({
      setor,
      valor,
    }))
    .sort((a, b) => b.valor - a.valor);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Valor relacionado por setor</CardTitle>
      </CardHeader>

      <CardContent>
        {dados.length > 0 ? (
          <div className="h-75 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dados}>
                <CartesianGrid vertical={false} strokeDasharray="3 3" />

                <XAxis
                  dataKey="setor"
                  tickLine={false}
                  axisLine={false}
                  fontSize={12}
                />

                <YAxis
                  tickLine={false}
                  axisLine={false}
                  fontSize={12}
                  tickFormatter={(value) =>
                    Number(value).toLocaleString("pt-BR", {
                      notation: "compact",
                      compactDisplay: "short",
                    })
                  }
                />

                <Tooltip
                  cursor={{
                    fill: "rgba(148, 163, 184, 0.08)",
                  }}
                  formatter={(value) => [
                    Number(value).toLocaleString("pt-BR", {
                      style: "currency",
                      currency: "BRL",
                    }),
                    "Valor",
                  ]}
                  contentStyle={{
                    borderRadius: "8px",
                    border: "1px solid var(--border)",
                    background: "var(--card)",
                  }}
                />

                <Bar
                  dataKey="valor"
                  fill="var(--primary)"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="flex h-75 items-center justify-center">
            <p className="text-sm text-muted-foreground">
              Nenhum dado encontrado.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
