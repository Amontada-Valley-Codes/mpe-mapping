"use client";

import {
  Download,
  FileSpreadsheet,
  FileText,
  Loader2,
} from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ApiError } from "@/lib/api/client";
import {
  baixarRelatorioEmpresas,
  type FormatoRelatorio,
} from "@/features/reports/services/relatorios.service";

type RelatorioConfigProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tipoRelatorio: string | null;
};

export function RelatorioConfig({
  open,
  onOpenChange,
  tipoRelatorio,
}: RelatorioConfigProps) {
  const [municipio, setMunicipio] = useState("todos");
  const [setor, setSetor] = useState("todos");
  const [porte, setPorte] = useState("todos");
  const [formato, setFormato] =
    useState<FormatoRelatorio>("xlsx");
  const [gerando, setGerando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function gerarRelatorio() {
    if (!tipoRelatorio || gerando) {
      return;
    }

    setGerando(true);
    setErro(null);

    try {
      await baixarRelatorioEmpresas({
        formato,
        municipio,
        setor,
        porte,
      });

      onOpenChange(false);
    } catch (caught) {
      if (caught instanceof ApiError) {
        setErro(caught.message);
      } else {
        setErro("Não foi possível gerar o relatório.");
      }
    } finally {
      setGerando(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!gerando) {
          setErro(null);
          onOpenChange(nextOpen);
        }
      }}
    >
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Configurar relatório</DialogTitle>

          <DialogDescription>
            Escolha os filtros e o formato do relatório que deseja
            gerar.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-5">
          <div className="rounded-xl border bg-muted/30 p-4">
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <FileText className="size-5" />
              </div>

              <div>
                <p className="text-xs text-muted-foreground">
                  Tipo de relatório
                </p>

                <p className="font-medium">
                  {tipoRelatorio ?? "Relatório de empresas"}
                </p>
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <span className="text-xs font-medium text-muted-foreground">
                Município
              </span>

              <Select
                value={municipio}
                onValueChange={(value) =>
                  setMunicipio(value ?? "todos")
                }
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Todos os municípios" />
                </SelectTrigger>

                <SelectContent>
                  <SelectItem value="todos">
                    Todos os municípios
                  </SelectItem>
                  <SelectItem value="Fortaleza">
                    Fortaleza
                  </SelectItem>
                  <SelectItem value="Sobral">Sobral</SelectItem>
                  <SelectItem value="Juazeiro do Norte">
                    Juazeiro do Norte
                  </SelectItem>
                  <SelectItem value="Caucaia">
                    Caucaia
                  </SelectItem>
                  <SelectItem value="Maracanaú">
                    Maracanaú
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <span className="text-xs font-medium text-muted-foreground">
                Setor
              </span>

              <Select
                value={setor}
                onValueChange={(value) =>
                  setSetor(value ?? "todos")
                }
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Todos os setores" />
                </SelectTrigger>

                <SelectContent>
                  <SelectItem value="todos">
                    Todos os setores
                  </SelectItem>
                  <SelectItem value="Comércio">
                    Comércio
                  </SelectItem>
                  <SelectItem value="Serviços">
                    Serviços
                  </SelectItem>
                  <SelectItem value="Tecnologia">
                    Tecnologia
                  </SelectItem>
                  <SelectItem value="Alimentação">
                    Alimentação
                  </SelectItem>
                  <SelectItem value="Construção">
                    Construção
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <span className="text-xs font-medium text-muted-foreground">
                Porte
              </span>

              <Select
                value={porte}
                onValueChange={(value) =>
                  setPorte(value ?? "todos")
                }
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Todos os portes" />
                </SelectTrigger>

                <SelectContent>
                  <SelectItem value="todos">
                    Todos os portes
                  </SelectItem>
                  <SelectItem value="ME">ME</SelectItem>
                  <SelectItem value="EPP">EPP</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <span className="text-xs font-medium text-muted-foreground">
                Formato
              </span>

              <Select
                value={formato}
                onValueChange={(value) => {
                  if (value === "xlsx" || value === "pdf") {
                    setFormato(value);
                  }
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Formato" />
                </SelectTrigger>

                <SelectContent>
                  <SelectItem value="xlsx">
                    <div className="flex items-center gap-2">
                      <FileSpreadsheet className="size-4" />
                      Excel (.xlsx)
                    </div>
                  </SelectItem>

                  <SelectItem value="pdf">
                    <div className="flex items-center gap-2">
                      <FileText className="size-4" />
                      PDF
                    </div>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {erro ? (
            <p
              role="alert"
              aria-live="polite"
              className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
            >
              {erro}
            </p>
          ) : null}

          <div className="flex justify-end gap-3 border-t pt-4">
            <Button
              type="button"
              variant="outline"
              disabled={gerando}
              onClick={() => onOpenChange(false)}
            >
              Cancelar
            </Button>

            <Button
              type="button"
              disabled={gerando || !tipoRelatorio}
              onClick={() => void gerarRelatorio()}
            >
              {gerando ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Gerando...
                </>
              ) : (
                <>
                  <Download className="size-4" />
                  Gerar relatório
                </>
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}