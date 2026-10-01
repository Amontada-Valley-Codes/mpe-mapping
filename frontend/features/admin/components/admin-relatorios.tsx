"use client";

import { Download, FileBarChart2, Loader2 } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

import { baixarRelatorioEmpresas } from "@/features/reports/services/relatorios.service";
import type { StatusAcessoRelatorio } from "@/features/reports/services/relatorios.service";

type RelatorioDisponivel = {
  titulo: string;
  descricao: string;
  acao: () => Promise<void>;
};

export function AdminRelatorios() {
  const [carregando, setCarregando] = useState<string | null>(null);
  const [erros, setErros] = useState<Record<string, string>>({});

  async function exportar(chave: string, executar: () => Promise<void>) {
    setCarregando(chave);
    setErros((atual) => ({ ...atual, [chave]: "" }));

    try {
      await executar();
    } catch (error) {
      setErros((atual) => ({
        ...atual,
        [chave]:
          error instanceof Error ? error.message : "Não foi possível gerar a exportação.",
      }));
    } finally {
      setCarregando(null);
    }
  }

  const relatorios: Array<RelatorioDisponivel & { chave: string }> = [
    {
      chave: "empresas-todas",
      titulo: "Todas as empresas cadastradas",
      descricao:
        "Diretório completo, com razão social, CNPJ, CNAEs, municípios de interesse e status.",
      acao: () => baixarRelatorioEmpresas(),
    },
    {
      chave: "empresas-pendentes",
      titulo: "Empresas pendentes",
      descricao: "Somente empresas aguardando decisão administrativa.",
      acao: () => baixarRelatorioEmpresas("PENDENTE" satisfies StatusAcessoRelatorio),
    },
    {
      chave: "empresas-suspensas",
      titulo: "Empresas suspensas",
      descricao: "Empresas com acesso suspenso e a justificativa registrada.",
      acao: () => baixarRelatorioEmpresas("SUSPENSO" satisfies StatusAcessoRelatorio),
    },
  ];

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {relatorios.map((relatorio) => (
        <Card key={relatorio.chave}>
          <CardHeader className="gap-2">
            <div className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <FileBarChart2 className="size-4.5" />
            </div>
            <CardTitle className="text-base">{relatorio.titulo}</CardTitle>
          </CardHeader>

          <CardContent className="flex flex-col gap-3">
            <p className="text-sm text-muted-foreground">{relatorio.descricao}</p>

            <Button
              size="sm"
              variant="outline"
              className="w-fit gap-2"
              disabled={carregando === relatorio.chave}
              onClick={() => void exportar(relatorio.chave, relatorio.acao)}
            >
              {carregando === relatorio.chave ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Download className="size-4" />
              )}
              Exportar Excel
            </Button>

            {erros[relatorio.chave] ? (
              <p className="text-xs text-destructive">{erros[relatorio.chave]}</p>
            ) : null}
          </CardContent>
        </Card>
      ))}

      <Card className="border-dashed">
        <CardHeader className="gap-2">
          <div className="flex size-9 items-center justify-center rounded-lg bg-muted text-muted-foreground">
            <FileBarChart2 className="size-4.5" />
          </div>
          <CardTitle className="text-base">Indicadores analíticos</CardTitle>
        </CardHeader>

        <CardContent>
          <p className="text-sm text-muted-foreground">
            A exportação dos indicadores por município e período fica dentro da própria
            página de{" "}
            <a href="/admin/analises" className="font-medium text-primary hover:underline">
              Análises administrativas
            </a>
            , junto dos filtros aplicados.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
