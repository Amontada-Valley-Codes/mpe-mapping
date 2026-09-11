"use client";

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import type { Empresa } from "@/features/companies/types/empresa";

type RankingMunicipiosProps = {
  empresas: Empresa[];
};

export function RankingMunicipios({
  empresas,
}: RankingMunicipiosProps) {
  const ranking = Object.entries(
    empresas.reduce<
      Record<
        string,
        {
          quantidade: number;
          valor: number;
        }
      >
    >((acc, empresa) => {
      if (!acc[empresa.municipio]) {
        acc[empresa.municipio] = {
          quantidade: 0,
          valor: 0,
        };
      }

      acc[empresa.municipio].quantidade += 1;
      acc[empresa.municipio].valor +=
        empresa.valorRelacionado;

      return acc;
    }, {}),
  )
    .map(([municipio, dados]) => ({
      municipio,
      quantidade: dados.quantidade,
      valor: dados.valor,
    }))
    .sort((a, b) => b.valor - a.valor)
    .slice(0, 10);

  const maiorValor = ranking[0]?.valor ?? 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">
          Ranking de municípios
        </CardTitle>
      </CardHeader>

      <CardContent>
        {ranking.length > 0 ? (
          <div className="flex flex-col gap-4">
            {ranking.map((item, index) => {
              const percentual =
                maiorValor > 0
                  ? (item.valor / maiorValor) * 100
                  : 0;

              return (
                <div
                  key={item.municipio}
                  className="space-y-2"
                >
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-primary/10 text-xs font-semibold text-primary">
                        {index + 1}
                      </span>

                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">
                          {item.municipio}
                        </p>

                        <p className="text-xs text-muted-foreground">
                          {item.quantidade}{" "}
                          {item.quantidade === 1
                            ? "empresa"
                            : "empresas"}
                        </p>
                      </div>
                    </div>

                    <span className="whitespace-nowrap text-sm font-semibold">
                      {item.valor.toLocaleString(
                        "pt-BR",
                        {
                          style: "currency",
                          currency: "BRL",
                        },
                      )}
                    </span>
                  </div>

                  <div className="h-2 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary transition-all"
                      style={{
                        width: `${percentual}%`,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="flex h-55 items-center justify-center">
            <p className="text-sm text-muted-foreground">
              Nenhum município encontrado.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}