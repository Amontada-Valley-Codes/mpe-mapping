"use client";

import {
  Building2,
  CalendarDays,
  CheckCircle2,
  FileText,
  Landmark,
  MapPin,
  MessageSquareText,
  ScrollText,
  WalletCards,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import type { Edital } from "@/features/opportunities/types/edital";

type EditalDetailsProps = {
  edital: Edital | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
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

export function EditalDetails({
  edital,
  open,
  onOpenChange,
}: EditalDetailsProps) {
  if (!edital) {
    return null;
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Detalhes do edital</DialogTitle>

          <DialogDescription>
            Informações completas da oportunidade de compra pública selecionada.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-6">
          {/* Cabeçalho */}
          <div className="rounded-xl border bg-card p-4">
            <div className="flex items-start gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <FileText className="size-5" />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-semibold">{edital.titulo}</h3>

                  <Badge variant={getStatusVariant(edital.status)}>
                    {edital.status}
                  </Badge>
                </div>

                <div className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
                  <Landmark className="size-4" />

                  <span>{edital.orgao}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Descrição */}
          <div>
            <h4 className="mb-3 text-sm font-semibold">Descrição</h4>

            <div className="rounded-xl border p-4">
              <p className="text-sm leading-6 text-muted-foreground">
                {edital.descricao}
              </p>
            </div>
          </div>

          {/* Objeto */}
          <div>
            <h4 className="mb-3 text-sm font-semibold">
              Objeto da contratação
            </h4>

            <div className="rounded-xl border p-4">
              <div className="flex gap-3">
                <ScrollText className="mt-0.5 size-5 shrink-0 text-primary" />

                <p className="text-sm leading-6">{edital.objeto}</p>
              </div>
            </div>
          </div>

          {/* Informações gerais */}
          <div>
            <h4 className="mb-3 text-sm font-semibold">Informações gerais</h4>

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
          </div>

          {/* Categoria */}
          <div>
            <h4 className="mb-3 text-sm font-semibold">
              Categoria / Natureza da despesa
            </h4>

            <div className="rounded-xl border p-4">
              <p className="text-sm font-medium">{edital.categoria}</p>
            </div>
          </div>

          {/* Valor */}
          <div>
            <h4 className="mb-3 text-sm font-semibold">
              Informações financeiras
            </h4>

            <div className="rounded-xl border p-4">
              <div className="flex items-center gap-3">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <WalletCards className="size-5" />
                </div>

                <div>
                  <p className="text-xs text-muted-foreground">
                    Valor estimado
                  </p>

                  <p className="text-xl font-bold">
                    {edital.valorEstimado.toLocaleString("pt-BR", {
                      style: "currency",
                      currency: "BRL",
                    })}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Datas */}
          <div>
            <h4 className="mb-3 text-sm font-semibold">Datas</h4>

            <div className="grid gap-3 sm:grid-cols-2">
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
          </div>

          {/* Requisitos */}
          <div>
            <h4 className="mb-3 text-sm font-semibold">
              Requisitos para participação
            </h4>

            <div className="rounded-xl border p-4">
              <div className="space-y-3">
                {edital.requisitos.map((requisito) => (
                  <div key={requisito} className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />

                    <span className="text-sm">{requisito}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Documentos */}
          <div>
            <h4 className="mb-3 text-sm font-semibold">Documentos exigidos</h4>

            <div className="rounded-xl border p-4">
              <ul className="space-y-2">
                {edital.documentos.map((documento) => (
                  <li
                    key={documento}
                    className="flex items-start gap-2 text-sm"
                  >
                    <FileText className="mt-0.5 size-4 shrink-0 text-primary" />

                    {documento}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Contato */}
          <div>
            <h4 className="mb-3 text-sm font-semibold">Contato</h4>

            <div className="rounded-xl border p-4">
              <div className="flex items-center gap-3">
                <MessageSquareText className="size-5 text-primary" />

                <span className="text-sm font-medium">{edital.contato}</span>
              </div>
            </div>
          </div>

          {/* Observações */}
          <div>
            <h4 className="mb-3 text-sm font-semibold">Observações</h4>

            <div className="rounded-xl border bg-muted/30 p-4">
              <p className="text-sm leading-6 text-muted-foreground">
                {edital.observacoes}
              </p>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
