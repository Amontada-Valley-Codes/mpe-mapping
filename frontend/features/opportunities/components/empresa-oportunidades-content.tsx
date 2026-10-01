"use client";

import { useRouter } from "next/navigation";

import {
  CalendarDays,
  CheckCircle2,
  FileText,
  Landmark,
  MapPin,
  Target,
  WalletCards,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import { editaisMock } from "@/features/opportunities/mocks/editais.mock";

export function EmpresaOportunidadesContent() {
  const router = useRouter();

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
    <div className="flex flex-col gap-6">
      {/* CABEÇALHO */}
      <div>
        <h1 className="text-3xl font-bold tracking-tight">
          Oportunidades
        </h1>

        <p className="mt-1 text-sm text-muted-foreground">
          Editais selecionados de acordo com o perfil da sua empresa.
        </p>
      </div>

      {/* INDICADORES */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardContent className="flex items-center gap-3 p-4">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Target className="size-4" />
            </div>

            <div>
              <p className="text-sm text-muted-foreground">
                Oportunidades
              </p>

              <p className="text-xl font-bold">
                {oportunidades.length}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center gap-3 p-4">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <CheckCircle2 className="size-4" />
            </div>

            <div>
              <p className="text-sm text-muted-foreground">
                Melhor compatibilidade
              </p>

              <p className="text-xl font-bold">
                {melhorCompatibilidade}%
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center gap-3 p-4">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <WalletCards className="size-4" />
            </div>

            <div>
              <p className="text-sm text-muted-foreground">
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
        <div className="mb-4">
          <h2 className="text-lg font-semibold tracking-tight">
            Recomendadas para sua empresa
          </h2>

          <p className="mt-1 text-sm text-muted-foreground">
            Oportunidades com maior compatibilidade com o seu perfil.
          </p>
        </div>

        {oportunidades.length > 0 ? (
          <div className="grid gap-4 xl:grid-cols-2">
            {oportunidades.map((oportunidade) => (
              <Card
                key={oportunidade.id}
                className="transition-colors hover:border-primary/40"
              >
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <CardTitle className="truncate text-base font-semibold">
                        {oportunidade.titulo}
                      </CardTitle>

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
                </CardHeader>

                <CardContent className="space-y-4">
                  {/* INFORMAÇÕES PRINCIPAIS */}
                  <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
                    <div className="flex items-center gap-2">
                      <MapPin className="size-4 shrink-0 text-primary" />

                      <span>{oportunidade.municipio}</span>
                    </div>

                    <div className="flex items-center gap-2">
                      <FileText className="size-4 shrink-0 text-primary" />

                      <span className="max-w-56 truncate">
                        {oportunidade.categoria}
                      </span>
                    </div>
                  </div>

                  {/* VALOR E PRAZO */}
                  <div className="flex flex-col gap-3 border-t pt-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex flex-wrap gap-x-5 gap-y-2">
                      <div className="flex items-center gap-2">
                        <WalletCards className="size-4 shrink-0 text-primary" />

                        <span className="text-sm font-medium">
                          {oportunidade.valorEstimado.toLocaleString(
                            "pt-BR",
                            {
                              style: "currency",
                              currency: "BRL",
                            },
                          )}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <CalendarDays className="size-4 shrink-0" />

                        <span>
                          {oportunidade.prazoEntrega}
                        </span>
                      </div>
                    </div>

                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        router.push(
                          `/empresa/oportunidades/${oportunidade.id}`,
                        )
                      }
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
            <CardContent className="flex min-h-40 flex-col items-center justify-center text-center">
              <FileText className="mb-3 size-7 text-muted-foreground" />

              <p className="text-sm font-medium">
                Nenhuma oportunidade encontrada
              </p>

              <p className="mt-1 text-xs text-muted-foreground">
                Não existem editais compatíveis no momento.
              </p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}