"use client";

import { useState } from "react";
import { Building2, Eye, FileText, Landmark, MapPin } from "lucide-react";

import { EditalDetails } from "@/features/opportunities/components/edital-details";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

import type { Edital } from "@/features/opportunities/types/edital";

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
        <CardContent className="flex min-h-48 flex-col items-center justify-center gap-3 p-6">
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
      <div className="grid gap-3 xl:grid-cols-2">
        {editais.map((edital) => (
          <Card
            key={edital.id}
            className="transition-colors hover:border-primary/40"
          >
            <CardContent className="space-y-4 p-4">
              {/* Cabeçalho */}
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="truncate text-2xl font-semibold">
                    {edital.titulo}
                  </h3>

                  <div className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Landmark className="size-3.5 shrink-0" />

                    <span className="truncate">{edital.orgao}</span>
                  </div>
                </div>

                <Badge
                  variant={getStatusVariant(edital.status)}
                  className="shrink-0 text-xs"
                >
                  {edital.status}
                </Badge>
              </div>

              {/* Informações principais */}
              <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs">
                <div className="flex items-center gap-1.5">
                  <MapPin className="size-3.5 text-primary" />

                  <span className="font-medium">{edital.municipio}</span>
                </div>

                <div className="flex items-center gap-1.5">
                  <Building2 className="size-3.5 text-primary" />

                  <span className="font-medium">{edital.modalidade}</span>
                </div>

                <div className="flex items-center gap-1.5 text-muted-foreground">
                  <FileText className="size-3.5 shrink-0" />

                  <span className="truncate">{edital.categoria}</span>  
                </div>
              </div>

              {/* Rodapé */}
              <div className="flex flex-wrap items-end justify-between gap-4 border-t pt-3">
                <div className="flex flex-wrap gap-x-6 gap-y-2">
                  <div>
                    <p className="text-[11px] text-muted-foreground">
                      Valor estimado
                    </p>

                    <p className="text-sm font-semibold">
                      {edital.valorEstimado.toLocaleString("pt-BR", {
                        style: "currency",
                        currency: "BRL",
                      })}
                    </p>
                  </div>

                  <div>
                    <p className="text-[11px] text-muted-foreground">
                      Publicado
                    </p>

                    <p className="text-xs font-medium">{edital.publicadoEm}</p>
                  </div>

                  <div>
                    <p className="text-[11px] text-muted-foreground">Prazo</p>

                    <p className="text-xs font-medium">{edital.prazoEntrega}</p>
                  </div>
                </div>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setEditalSelecionado(edital)}
                >
                  <Eye className="size-3.5" />
                  Detalhes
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
