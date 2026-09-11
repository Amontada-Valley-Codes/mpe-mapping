"use client";

import { useState } from "react";

import {
  CalendarDays,
  CheckCircle2,
  FileText,
  Landmark,
  MapPin,
  Target,
  WalletCards,
} from "lucide-react";

import { EditalDetails } from "@/features/opportunities/components/edital-details";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

import { editaisMock } from "@/features/opportunities/mocks/editais.mock";

import type { Edital } from "@/features/opportunities/types/edital";

export function EmpresaOportunidadesContent() {
  const [oportunidadeSelecionada, setOportunidadeSelecionada] =
    useState<Edital | null>(null);

  const oportunidades = editaisMock
    .filter(
      (edital) =>
        edital.status === "Aberto" && (edital.compatibilidade ?? 0) >= 60,
    )
    .sort((a, b) => (b.compatibilidade ?? 0) - (a.compatibilidade ?? 0));

  const valorTotal = oportunidades.reduce(
    (total, oportunidade) => total + oportunidade.valorEstimado,
    0,
  );

  const melhorCompatibilidade =
    oportunidades.length > 0
      ? Math.max(
          ...oportunidades.map(
            (oportunidade) => oportunidade.compatibilidade ?? 0,
          ),
        )
      : 0;

  return (
    <>
      <div className="flex flex-col gap-5">
        {/* CABEÇALHO */}
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Oportunidades</h1>

          <p className="mt-1 text-sm text-muted-foreground">
            Editais selecionados de acordo com o perfil da sua empresa.
          </p>
        </div>

        {/* INDICADORES */}
        <div className="grid gap-3 md:grid-cols-3">
          <Card>
            <CardContent className="flex items-center gap-3 p-4">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Target className="size-4" />
              </div>

              <div>
                <p className="text-xs text-muted-foreground">Oportunidades</p>

                <p className="text-xl font-bold">{oportunidades.length}</p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex items-center gap-3 p-4">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <CheckCircle2 className="size-4" />
              </div>

              <div>
                <p className="text-xs text-muted-foreground">
                  Melhor compatibilidade
                </p>

                <p className="text-xl font-bold">{melhorCompatibilidade}%</p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex items-center gap-3 p-4">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <WalletCards className="size-4" />
              </div>

              <div>
                <p className="text-xs text-muted-foreground">
                  Valor disponível
                </p>

                <p className="text-xl font-bold">
                  {valorTotal.toLocaleString("pt-BR", {
                    style: "currency",
                    currency: "BRL",
                    maximumFractionDigits: 0,
                  })}
                </p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* LISTA */}
        <div>
          <div className="mb-3  ">
            <h2 className="font-semibold text-3xl">Recomendadas para sua empresa</h2>

            <p className="text-sm text-muted-foreground">
              Oportunidades com maior compatibilidade com o seu perfil.
            </p>
          </div>

          {oportunidades.length > 0 ? (
            <div className="grid gap-3 xl:grid-cols-2">
              {oportunidades.map((oportunidade) => (
                <Card
                  key={oportunidade.id}
                  className="transition-colors hover:border-primary/40"
                >
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <CardTitle className="truncate text-2xl">
                          {oportunidade.titulo}
                        </CardTitle>

                        <div className="mt-1.5 flex items-center gap-2 text-xs text-muted-foreground">
                          <Landmark className="size-3.5 shrink-0" />

                          <span className="truncate">{oportunidade.orgao}</span>
                        </div>
                      </div>

                      <Badge className="shrink-0">
                        {oportunidade.compatibilidade ?? 0}%
                      </Badge>
                    </div>
                  </CardHeader>

                  <CardContent className="space-y-3">
                    {/* INFORMAÇÕES PRINCIPAIS */}
                    <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
                      <div className="flex items-center gap-1.5">
                        <MapPin className="size-4 text-primary" />

                        <span>{oportunidade.municipio}</span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <FileText className="size-4 text-primary" />

                        <span className="max-w-56 truncate">
                          {oportunidade.categoria}
                        </span>
                      </div>
                    </div>

                    {/* VALOR E PRAZO */}
                    <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-3">
                      <div className="flex flex-wrap gap-x-5 gap-y-2">
                        <div className="flex items-center gap-1.5">
                          <WalletCards className="size-4 text-primary" />

                          <span className="text-sm font-semibold">
                            {oportunidade.valorEstimado.toLocaleString(
                              "pt-BR",
                              {
                                style: "currency",
                                currency: "BRL",
                              },
                            )}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                          <CalendarDays className="size-4" />

                          <span>{oportunidade.prazoEntrega}</span>
                        </div>
                      </div>

                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setOportunidadeSelecionada(oportunidade)}
                      >
                        Ver detalhes
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <Card>
              <CardContent className="flex min-h-40 flex-col items-center justify-center">
                <FileText className="mb-3 size-8 text-muted-foreground" />

                <p className="font-medium">Nenhuma oportunidade encontrada</p>

                <p className="mt-1 text-sm text-muted-foreground">
                  Não existem editais compatíveis no momento.
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      <EditalDetails
        edital={oportunidadeSelecionada}
        open={oportunidadeSelecionada !== null}
        onOpenChange={(open) => {
          if (!open) {
            setOportunidadeSelecionada(null);
          }
        }}
      />
    </>
  );
}
