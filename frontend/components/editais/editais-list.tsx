"use client";

import { useState } from "react";
import {
  Building2,
  CalendarDays,
  Eye,
  FileText,
  Landmark,
  MapPin,
  WalletCards,
} from "lucide-react";

import { EditalDetails } from "@/components/editais/edital-details";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import type { Edital } from "@/types/edital";

type EditaisListProps = {
  editais: Edital[];
};

function getStatusVariant(status: string) {
  if (status === "Aberto") {
    return "default";
  }

  if (status === "Encerrado") {
    return "secondary";
  }

  return "outline";
}

export function EditaisList({ editais }: EditaisListProps) {
  const [editalSelecionado, setEditalSelecionado] = useState<Edital | null>(
    null,
  );

  if (editais.length === 0) {
    return (
      <Card>
        <CardContent className="flex min-h-56 flex-col items-center justify-center gap-3">
          <FileText className="size-8 text-muted-foreground" />

          <div className="text-center">
            <p className="font-medium">Nenhum edital encontrado</p>

            <p className="mt-1 text-sm text-muted-foreground">
              Altere ou limpe os filtros para visualizar outras oportunidades.
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <div className="grid gap-4 xl:grid-cols-2">
        {editais.map((edital) => (
          <Card
            key={edital.id}
            className="transition-colors hover:border-primary/40"
          >
            <CardHeader>
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <CardTitle className="text-base leading-6">
                    {edital.titulo}
                  </CardTitle>

                  <div className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
                    <Landmark className="size-4 shrink-0" />

                    <span className="truncate">{edital.orgao}</span>
                  </div>
                </div>

                <Badge
                  variant={getStatusVariant(edital.status)}
                  className="shrink-0"
                >
                  {edital.status}
                </Badge>
              </div>
            </CardHeader>

            <CardContent className="space-y-5">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-lg border p-3">
                  <p className="text-xs text-muted-foreground">Município</p>

                  <div className="mt-1 flex items-center gap-2">
                    <MapPin className="size-4 text-primary" />

                    <span className="text-sm font-medium">
                      {edital.municipio}
                    </span>
                  </div>
                </div>

                <div className="rounded-lg border p-3">
                  <p className="text-xs text-muted-foreground">Modalidade</p>

                  <div className="mt-1 flex items-center gap-2">
                    <Building2 className="size-4 text-primary" />

                    <span className="text-sm font-medium">
                      {edital.modalidade}
                    </span>
                  </div>
                </div>
              </div>

              <div className="rounded-lg border p-3">
                <p className="text-xs text-muted-foreground">
                  Categoria / Natureza da despesa
                </p>

                <p className="mt-1 text-sm font-medium">{edital.categoria}</p>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-lg border p-3">
                  <p className="text-xs text-muted-foreground">
                    Valor estimado
                  </p>

                  <div className="mt-1 flex items-center gap-2">
                    <WalletCards className="size-4 text-primary" />

                    <span className="text-sm font-semibold">
                      {edital.valorEstimado.toLocaleString("pt-BR", {
                        style: "currency",
                        currency: "BRL",
                      })}
                    </span>
                  </div>
                </div>

                <div className="rounded-lg border p-3">
                  <p className="text-xs text-muted-foreground">Publicado em</p>

                  <div className="mt-1 flex items-center gap-2">
                    <CalendarDays className="size-4 text-primary" />

                    <span className="text-sm font-medium">
                      {edital.publicadoEm}
                    </span>
                  </div>
                </div>

                <div className="rounded-lg border p-3">
                  <p className="text-xs text-muted-foreground">Prazo</p>

                  <div className="mt-1 flex items-center gap-2">
                    <CalendarDays className="size-4 text-primary" />

                    <span className="text-sm font-medium">
                      {edital.prazoEntrega}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex justify-end border-t pt-4">
                <Button
                  variant="outline"
                  onClick={() => setEditalSelecionado(edital)}
                >
                  <Eye className="size-4" />
                  Ver detalhes
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <EditalDetails
        edital={editalSelecionado}
        open={editalSelecionado !== null}
        onOpenChange={(open) => {
          if (!open) {
            setEditalSelecionado(null);
          }
        }}
      />
    </>
  );
}
