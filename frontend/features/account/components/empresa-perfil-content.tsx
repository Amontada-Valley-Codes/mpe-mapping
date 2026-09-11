"use client";

import { Building2, MapPin, ReceiptText, Store } from "lucide-react";

import { empresaLogadaMock } from "@/features/account/mocks/empresa-logada.mock";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function EmpresaPerfilContent() {
  const empresa = empresaLogadaMock;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Minha empresa</h1>

        <p className="mt-1 text-sm text-muted-foreground">
          Consulte as informações utilizadas para identificar oportunidades
          compatíveis com o seu negócio.
        </p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Building2 className="size-5" />
            </div>

            <div>
              <CardTitle className="text-base">
                {empresa.nomeFantasia}
              </CardTitle>

              <p className="mt-1 text-sm text-muted-foreground">
                {empresa.razaoSocial}
              </p>
            </div>
          </div>
        </CardHeader>

        <CardContent>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            <div className="rounded-xl border p-4">
              <p className="text-xs text-muted-foreground">CNPJ</p>

              <p className="mt-1 text-sm font-medium">{empresa.cnpj}</p>
            </div>

            <div className="rounded-xl border p-4">
              <p className="text-xs text-muted-foreground">Município</p>

              <div className="mt-1 flex items-center gap-2">
                <MapPin className="size-4 text-primary" />

                <p className="text-sm font-medium">
                  {empresa.municipio} - {empresa.uf}
                </p>
              </div>
            </div>

            <div className="rounded-xl border p-4">
              <p className="text-xs text-muted-foreground">Porte</p>

              <div className="mt-1 flex items-center gap-2">
                <Store className="size-4 text-primary" />

                <p className="text-sm font-medium">{empresa.porte}</p>
              </div>
            </div>

            <div className="rounded-xl border p-4">
              <p className="text-xs text-muted-foreground">Setor</p>

              <p className="mt-1 text-sm font-medium">{empresa.setor}</p>
            </div>

            <div className="rounded-xl border p-4 md:col-span-2">
              <p className="text-xs text-muted-foreground">
                Natureza de despesa relacionada
              </p>

              <div className="mt-1 flex items-center gap-2">
                <ReceiptText className="size-4 text-primary" />

                <p className="text-sm font-medium">{empresa.naturezaDespesa}</p>
              </div>
            </div>

            <div className="rounded-xl border p-4 md:col-span-2 xl:col-span-3">
              <p className="text-xs text-muted-foreground">E-mail</p>

              <p className="mt-1 text-sm font-medium">{empresa.email}</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
