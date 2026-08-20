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

import { EditalDetails } from "@/components/editais/edital-details";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

import { editaisMock } from "@/mocks/editais.mock";

import type { Edital } from "@/types/edital";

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
      <div className="flex flex-col gap-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Oportunidades</h1>

          <p className="mt-1 text-sm text-muted-foreground">
            Editais selecionados de acordo com o perfil da sua empresa.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardContent className="flex items-center gap-4 p-5">
              <div className="flex size-11 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Target className="size-5" />
              </div>

              <div>
                <p className="text-sm text-muted-foreground">Oportunidades</p>

                <p className="text-2xl font-bold">{oportunidades.length}</p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex items-center gap-4 p-5">
              <div className="flex size-11 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <CheckCircle2 className="size-5" />
              </div>

              <div>
                <p className="text-sm text-muted-foreground">
                  Melhor compatibilidade
                </p>

                <p className="text-2xl font-bold">{melhorCompatibilidade}%</p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex items-center gap-4 p-5">
              <div className="flex size-11 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <WalletCards className="size-5" />
              </div>

              <div>
                <p className="text-sm text-muted-foreground">
                  Valor disponível
                </p>

                <p className="text-xl font-bold">
                  {valorTotal.toLocaleString("pt-BR", {
                    style: "currency",
                    currency: "BRL",
                  })}
                </p>
              </div>
            </CardContent>
          </Card>
        </div>

        <div>
          <div className="mb-4">
            <h2 className="font-semibold">Recomendadas para sua empresa</h2>

            <p className="mt-1 text-sm text-muted-foreground">
              A compatibilidade considera localização, setor, porte e natureza
              da oportunidade.
            </p>
          </div>

          {oportunidades.length > 0 ? (
            <div className="grid gap-4 xl:grid-cols-2">
              {oportunidades.map((oportunidade) => (
                <Card
                  key={oportunidade.id}
                  className="transition-colors hover:border-primary/40"
                >
                  <CardHeader>
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <CardTitle className="text-base leading-6">
                          {oportunidade.titulo}
                        </CardTitle>

                        <div className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
                          <Landmark className="size-4 shrink-0" />

                          <span className="truncate">{oportunidade.orgao}</span>
                        </div>
                      </div>

                      <Badge>
                        {oportunidade.compatibilidade ?? 0}% compatível
                      </Badge>
                    </div>
                  </CardHeader>

                  <CardContent className="space-y-4">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="rounded-lg border p-3">
                        <p className="text-xs text-muted-foreground">
                          Município
                        </p>

                        <div className="mt-1 flex items-center gap-2">
                          <MapPin className="size-4 text-primary" />

                          <span className="text-sm font-medium">
                            {oportunidade.municipio}
                          </span>
                        </div>
                      </div>

                      <div className="rounded-lg border p-3">
                        <p className="text-xs text-muted-foreground">
                          Valor estimado
                        </p>

                        <div className="mt-1 flex items-center gap-2">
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
                      </div>
                    </div>

                    <div className="rounded-lg border p-3">
                      <p className="text-xs text-muted-foreground">Categoria</p>

                      <div className="mt-1 flex items-center gap-2">
                        <FileText className="size-4 text-primary" />

                        <span className="text-sm font-medium">
                          {oportunidade.categoria}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <CalendarDays className="size-4" />
                        Prazo: {oportunidade.prazoEntrega}
                      </div>

                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setOportunidadeSelecionada(oportunidade)}
                      >
                        Ver oportunidade
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <Card>
              <CardContent className="flex min-h-48 flex-col items-center justify-center">
                <FileText className="mb-3 size-8 text-muted-foreground" />

                <p className="font-medium">Nenhuma oportunidade encontrada</p>

                <p className="mt-1 text-sm text-muted-foreground">
                  Não existem editais compatíveis com o perfil da empresa no
                  momento.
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
