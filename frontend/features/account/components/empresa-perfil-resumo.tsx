"use client";

import Link from "next/link";

import { Building2, MapPin, ReceiptText, Store } from "lucide-react";

import { empresaLogadaMock } from "@/features/account/mocks/empresa-logada.mock";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function EmpresaPerfilResumo() {
  const empresa = empresaLogadaMock;

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-4">
        <div>
          <CardTitle className="text-base">Perfil cadastral</CardTitle>

          <p className="mt-1 text-sm text-muted-foreground">
            Informações usadas para encontrar oportunidades compatíveis.
          </p>
        </div>

        <Button
          variant="ghost"
          size="sm"
          nativeButton={false}
          render={<Link href="/empresa/perfil" />}
        >
          Ver perfil
        </Button>
      </CardHeader>

      <CardContent>
        <div className="flex flex-col gap-4">
          <div className="rounded-xl border p-4">
            <div className="flex items-start gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Building2 className="size-5" />
              </div>

              <div className="min-w-0">
                <p className="truncate font-semibold">{empresa.nomeFantasia}</p>

                <p className="mt-1 truncate text-sm text-muted-foreground">
                  {empresa.razaoSocial}
                </p>
              </div>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg border p-3">
              <p className="text-xs text-muted-foreground">Município</p>

              <div className="mt-1 flex items-center gap-2">
                <MapPin className="size-4 shrink-0 text-primary" />

                <span className="text-sm font-medium">
                  {empresa.municipio} - {empresa.uf}
                </span>
              </div>
            </div>

            <div className="rounded-lg border p-3">
              <p className="text-xs text-muted-foreground">Porte</p>

              <div className="mt-1 flex items-center gap-2">
                <Store className="size-4 shrink-0 text-primary" />

                <span className="text-sm font-medium">{empresa.porte}</span>
              </div>
            </div>

            <div className="rounded-lg border p-3">
              <p className="text-xs text-muted-foreground">Setor</p>

              <p className="mt-1 text-sm font-medium">{empresa.setor}</p>
            </div>

            <div className="rounded-lg border p-3">
              <p className="text-xs text-muted-foreground">
                Natureza relacionada
              </p>

              <div className="mt-1 flex items-center gap-2">
                <ReceiptText className="size-4 shrink-0 text-primary" />

                <span className="text-sm font-medium">
                  {empresa.naturezaDespesa}
                </span>
              </div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
