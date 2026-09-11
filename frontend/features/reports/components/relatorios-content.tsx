"use client";

import { useState } from "react";

import {
  Building2,
  FileSpreadsheet,
  FileText,
  MapPinned,
  ReceiptText,
  Store,
} from "lucide-react";

import { RelatorioConfig } from "@/features/reports/components/relatorio-config";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const relatorios = [
  {
    id: "empresas",
    titulo: "Relatório de empresas",
    descricao: "Lista consolidada das Micro e Pequenas Empresas mapeadas.",
    icon: Building2,
  },
  {
    id: "municipios",
    titulo: "Relatório por municípios",
    descricao: "Distribuição das MPEs e valores relacionados por município.",
    icon: MapPinned,
  },
  {
    id: "setores",
    titulo: "Relatório por setores",
    descricao:
      "Análise das empresas agrupadas pelos principais setores econômicos.",
    icon: Store,
  },
  {
    id: "despesas",
    titulo: "Relatório de despesas",
    descricao: "Valores relacionados às naturezas de despesa analisadas.",
    icon: ReceiptText,
  },
  {
    id: "editais",
    titulo: "Relatório de editais",
    descricao: "Resumo das oportunidades de compras públicas cadastradas.",
    icon: FileText,
  },
];

export function RelatoriosContent() {
  const [tipoSelecionado, setTipoSelecionado] = useState<string | null>(null);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Relatórios</h1>

        <p className="mt-1 text-sm text-muted-foreground">
          Gere e baixe relatórios consolidados a partir dos dados da plataforma.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {relatorios.map((relatorio) => {
          const Icon = relatorio.icon;

          return (
            <Card
              key={relatorio.id}
              className="transition-colors hover:border-primary/40"
            >
              <CardHeader>
                <div className="flex items-start gap-3">
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Icon className="size-5" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <CardTitle className="text-base">
                      {relatorio.titulo}
                    </CardTitle>

                    <p className="mt-1 text-sm leading-6 text-muted-foreground">
                      {relatorio.descricao}
                    </p>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="space-y-4">
                <div className="flex items-center gap-4 text-xs text-muted-foreground">
                  <div className="flex items-center gap-1.5">
                    <FileSpreadsheet className="size-4" />
                    Excel (.xlsx)
                  </div>

                  <div className="flex items-center gap-1.5">
                    <FileText className="size-4" />
                    PDF
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setTipoSelecionado(relatorio.titulo)}
                  className="text-sm font-medium text-primary hover:underline"
                >
                  Configurar relatório
                </button>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <RelatorioConfig
        open={tipoSelecionado !== null}
        tipoRelatorio={tipoSelecionado}
        onOpenChange={(open) => {
          if (!open) {
            setTipoSelecionado(null);
          }
        }}
      />
    </div>
  );
}
