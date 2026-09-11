"use client";

import { Building2, MapPin, ReceiptText, WalletCards } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import type { Empresa } from "@/features/companies/types/empresa";

type EmpresaDetailsProps = {
  empresa: Empresa | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function EmpresaDetails({
  empresa,
  open,
  onOpenChange,
}: EmpresaDetailsProps) {
  if (!empresa) {
    return null;
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Detalhes da empresa</DialogTitle>

          <DialogDescription>
            Informações cadastrais e dados relacionados à empresa selecionada.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-6">
          {/* Empresa */}
          <div className="rounded-xl border bg-card p-4">
            <div className="flex items-start gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Building2 className="size-5" />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-semibold">{empresa.nomeFantasia}</h3>

                  <Badge variant="secondary">{empresa.porte}</Badge>
                </div>

                <p className="mt-1 text-sm text-muted-foreground">
                  {empresa.razaoSocial}
                </p>

                <p className="mt-1 text-xs text-muted-foreground">
                  CNPJ: {empresa.cnpj}
                </p>
              </div>
            </div>
          </div>

          {/* Informações */}
          <div>
            <h4 className="mb-3 text-sm font-semibold">
              Informações empresariais
            </h4>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-lg border p-3">
                <p className="text-xs text-muted-foreground">Município</p>

                <div className="mt-1 flex items-center gap-2">
                  <MapPin className="size-4 text-primary" />

                  <span className="text-sm font-medium">
                    {empresa.municipio}
                  </span>
                </div>
              </div>

              <div className="rounded-lg border p-3">
                <p className="text-xs text-muted-foreground">Setor</p>

                <p className="mt-1 text-sm font-medium">{empresa.setor}</p>
              </div>
            </div>
          </div>

          {/* Natureza */}
          <div>
            <h4 className="mb-3 text-sm font-semibold">
              Natureza da despesa relacionada
            </h4>

            <div className="rounded-xl border p-4">
              <div className="flex gap-3">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <ReceiptText className="size-4" />
                </div>

                <div>
                  <p className="text-sm font-medium">
                    {empresa.naturezaDespesa}
                  </p>

                  <p className="mt-1 text-xs text-muted-foreground">
                    Natureza de despesa vinculada aos dados analisados.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Valor */}
          <div>
            <h4 className="mb-3 text-sm font-semibold">Dados financeiros</h4>

            <div className="rounded-xl border p-4">
              <div className="flex items-center gap-3">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <WalletCards className="size-5" />
                </div>

                <div>
                  <p className="text-xs text-muted-foreground">
                    Valor relacionado
                  </p>

                  <p className="text-xl font-bold">
                    {empresa.valorRelacionado.toLocaleString("pt-BR", {
                      style: "currency",
                      currency: "BRL",
                    })}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
