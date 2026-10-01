"use client";

import Link from "next/link";

import { CalendarDays, FileText, Landmark, WalletCards } from "lucide-react";

import { editaisMock } from "@/features/opportunities/mocks/editais.mock";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export function EmpresaOportunidadesResumo() {
  const oportunidades = editaisMock
    .filter(
      (edital) =>
        edital.status === "Aberto" && (edital.compatibilidade ?? 0) >= 60,
    )
    .sort((a, b) => (b.compatibilidade ?? 0) - (a.compatibilidade ?? 0))
    .slice(0, 3);

  return (
    <Card>
      <CardHeader className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <CardTitle className="text-lg font-semibold tracking-tight">
            Oportunidades recomendadas
          </CardTitle>

          <p className="mt-1 text-sm text-muted-foreground">
            Editais com maior compatibilidade com sua empresa.
          </p>
        </div>

        <Button
          variant="ghost"
          size="sm"
          nativeButton={false}
          render={<Link href="/empresa/oportunidades" />}
        >
          Ver todas
        </Button>
      </CardHeader>

      <CardContent>
        {oportunidades.length > 0 ? (
          <div className="flex flex-col divide-y">
            {oportunidades.map((oportunidade) => (
              <div
                key={oportunidade.id}
                className="flex flex-col gap-4 py-4 first:pt-0 last:pb-0"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <FileText className="size-4 shrink-0 text-primary" />

                      <p className="truncate text-base font-semibold">
                        {oportunidade.titulo}
                      </p>
                    </div>

                    <div className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
                      <Landmark className="size-4 shrink-0" />

                      <span className="truncate">
                        {oportunidade.orgao}
                      </span>
                    </div>
                  </div>

                  <Badge className="shrink-0">
                    {oportunidade.compatibilidade ?? 0}%
                  </Badge>
                </div>

                <div className="flex flex-col gap-2 text-sm sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-2">
                    <WalletCards className="size-4 shrink-0 text-primary" />

                    <span className="font-medium">
                      {oportunidade.valorEstimado.toLocaleString("pt-BR", {
                        style: "currency",
                        currency: "BRL",
                      })}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 text-muted-foreground">
                    <CalendarDays className="size-4 shrink-0" />

                    <span>
                      Prazo: {oportunidade.prazoEntrega}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex min-h-40 flex-col items-center justify-center text-center">
            <FileText className="mb-3 size-7 text-muted-foreground" />

            <p className="text-sm font-medium">
              Nenhuma oportunidade encontrada
            </p>

            <p className="mt-1 text-xs text-muted-foreground">
              Não há editais compatíveis no momento.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}