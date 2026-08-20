"use client";

import { useState } from "react";
import { Download, FileText } from "lucide-react";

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

import { empresasMock } from "@/mocks/empresas.mock";
import { editaisMock } from "@/mocks/editais.mock";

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
  const [formato, setFormato] = useState("csv");

  function baixarCSV(conteudo: string, nomeArquivo: string) {
    const blob = new Blob(["\uFEFF" + conteudo], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;
    link.download = nomeArquivo;

    document.body.appendChild(link);

    link.click();

    document.body.removeChild(link);

    URL.revokeObjectURL(url);
  }

  function gerarRelatorioEmpresas() {
    const empresasFiltradas = empresasMock.filter((empresa) => {
      const municipioValido =
        municipio === "todos" || empresa.municipio === municipio;

      const setorValido = setor === "todos" || empresa.setor === setor;

      const porteValido = porte === "todos" || empresa.porte === porte;

      return municipioValido && setorValido && porteValido;
    });

    const cabecalho = [
      "Nome Fantasia",
      "Razão Social",
      "CNPJ",
      "Município",
      "Setor",
      "Porte",
      "Natureza da Despesa",
      "Valor Relacionado",
    ];

    const linhas = empresasFiltradas.map((empresa) => [
      empresa.nomeFantasia,
      empresa.razaoSocial,
      empresa.cnpj,
      empresa.municipio,
      empresa.setor,
      empresa.porte,
      empresa.naturezaDespesa,
      empresa.valorRelacionado.toFixed(2),
    ]);

    const csv = [cabecalho, ...linhas]
      .map((linha) =>
        linha
          .map((valor) => `"${String(valor).replaceAll('"', '""')}"`)
          .join(";"),
      )
      .join("\n");

    baixarCSV(csv, "relatorio-empresas.csv");
  }

  function gerarRelatorioMunicipios() {
    const empresasFiltradas = empresasMock.filter((empresa) => {
      const municipioValido =
        municipio === "todos" || empresa.municipio === municipio;

      const setorValido = setor === "todos" || empresa.setor === setor;

      const porteValido = porte === "todos" || empresa.porte === porte;

      return municipioValido && setorValido && porteValido;
    });

    const agrupado = empresasFiltradas.reduce<
      Record<
        string,
        {
          quantidade: number;
          valor: number;
        }
      >
    >((acc, empresa) => {
      if (!acc[empresa.municipio]) {
        acc[empresa.municipio] = {
          quantidade: 0,
          valor: 0,
        };
      }

      acc[empresa.municipio].quantidade += 1;
      acc[empresa.municipio].valor += empresa.valorRelacionado;

      return acc;
    }, {});

    const cabecalho = [
      "Município",
      "Quantidade de Empresas",
      "Valor Relacionado",
    ];

    const linhas = Object.entries(agrupado).map(([nomeMunicipio, dados]) => [
      nomeMunicipio,
      dados.quantidade,
      dados.valor.toFixed(2),
    ]);

    const csv = [cabecalho, ...linhas]
      .map((linha) =>
        linha
          .map((valor) => `"${String(valor).replaceAll('"', '""')}"`)
          .join(";"),
      )
      .join("\n");

    baixarCSV(csv, "relatorio-municipios.csv");
  }

  function gerarRelatorioSetores() {
    const empresasFiltradas = empresasMock.filter((empresa) => {
      const municipioValido =
        municipio === "todos" || empresa.municipio === municipio;

      const setorValido = setor === "todos" || empresa.setor === setor;

      const porteValido = porte === "todos" || empresa.porte === porte;

      return municipioValido && setorValido && porteValido;
    });

    const agrupado = empresasFiltradas.reduce<
      Record<
        string,
        {
          quantidade: number;
          valor: number;
        }
      >
    >((acc, empresa) => {
      if (!acc[empresa.setor]) {
        acc[empresa.setor] = {
          quantidade: 0,
          valor: 0,
        };
      }

      acc[empresa.setor].quantidade += 1;
      acc[empresa.setor].valor += empresa.valorRelacionado;

      return acc;
    }, {});

    const cabecalho = ["Setor", "Quantidade de Empresas", "Valor Relacionado"];

    const linhas = Object.entries(agrupado).map(([nomeSetor, dados]) => [
      nomeSetor,
      dados.quantidade,
      dados.valor.toFixed(2),
    ]);

    const csv = [cabecalho, ...linhas]
      .map((linha) =>
        linha
          .map((valor) => `"${String(valor).replaceAll('"', '""')}"`)
          .join(";"),
      )
      .join("\n");

    baixarCSV(csv, "relatorio-setores.csv");
  }

  function gerarRelatorioDespesas() {
    const empresasFiltradas = empresasMock.filter((empresa) => {
      const municipioValido =
        municipio === "todos" || empresa.municipio === municipio;

      const setorValido = setor === "todos" || empresa.setor === setor;

      const porteValido = porte === "todos" || empresa.porte === porte;

      return municipioValido && setorValido && porteValido;
    });

    const agrupado = empresasFiltradas.reduce<
      Record<
        string,
        {
          quantidade: number;
          valor: number;
        }
      >
    >((acc, empresa) => {
      if (!acc[empresa.naturezaDespesa]) {
        acc[empresa.naturezaDespesa] = {
          quantidade: 0,
          valor: 0,
        };
      }

      acc[empresa.naturezaDespesa].quantidade += 1;
      acc[empresa.naturezaDespesa].valor += empresa.valorRelacionado;

      return acc;
    }, {});

    const cabecalho = [
      "Natureza da Despesa",
      "Quantidade de Empresas",
      "Valor Relacionado",
    ];

    const linhas = Object.entries(agrupado).map(([natureza, dados]) => [
      natureza,
      dados.quantidade,
      dados.valor.toFixed(2),
    ]);

    const csv = [cabecalho, ...linhas]
      .map((linha) =>
        linha
          .map((valor) => `"${String(valor).replaceAll('"', '""')}"`)
          .join(";"),
      )
      .join("\n");

    baixarCSV(csv, "relatorio-despesas.csv");
  }

  function gerarRelatorioEditais() {
    const editaisFiltrados = editaisMock.filter((edital) => {
      return municipio === "todos" || edital.municipio === municipio;
    });

    const cabecalho = [
      "Título",
      "Órgão",
      "Município",
      "Modalidade",
      "Categoria",
      "Status",
      "Valor Estimado",
      "Publicado em",
      "Prazo",
    ];

    const linhas = editaisFiltrados.map((edital) => [
      edital.titulo,
      edital.orgao,
      edital.municipio,
      edital.modalidade,
      edital.categoria,
      edital.status,
      edital.valorEstimado.toFixed(2),
      edital.publicadoEm,
      edital.prazoEntrega,
    ]);

    const csv = [cabecalho, ...linhas]
      .map((linha) =>
        linha
          .map((valor) => `"${String(valor).replaceAll('"', '""')}"`)
          .join(";"),
      )
      .join("\n");

    baixarCSV(csv, "relatorio-editais.csv");
  }

  function gerarRelatorio() {
    if (formato !== "csv") {
      return;
    }

    if (tipoRelatorio === "Relatório de empresas") {
      gerarRelatorioEmpresas();
    }

    if (tipoRelatorio === "Relatório por municípios") {
      gerarRelatorioMunicipios();
    }

    if (tipoRelatorio === "Relatório por setores") {
      gerarRelatorioSetores();
    }

    if (tipoRelatorio === "Relatório de despesas") {
      gerarRelatorioDespesas();
    }

    if (tipoRelatorio === "Relatório de editais") {
      gerarRelatorioEditais();
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Configurar relatório</DialogTitle>

          <DialogDescription>
            Escolha os filtros e o formato do relatório que deseja gerar.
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
                  {tipoRelatorio ?? "Não selecionado"}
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
                onValueChange={(value) => setMunicipio(value ?? "todos")}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Todos os municípios" />
                </SelectTrigger>

                <SelectContent>
                  <SelectItem value="todos">Todos os municípios</SelectItem>
                  <SelectItem value="Fortaleza">Fortaleza</SelectItem>
                  <SelectItem value="Sobral">Sobral</SelectItem>
                  <SelectItem value="Juazeiro do Norte">
                    Juazeiro do Norte
                  </SelectItem>
                  <SelectItem value="Caucaia">Caucaia</SelectItem>
                  <SelectItem value="Maracanaú">Maracanaú</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <span className="text-xs font-medium text-muted-foreground">
                Setor
              </span>

              <Select
                value={setor}
                onValueChange={(value) => setSetor(value ?? "todos")}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Todos os setores" />
                </SelectTrigger>

                <SelectContent>
                  <SelectItem value="todos">Todos os setores</SelectItem>
                  <SelectItem value="Comércio">Comércio</SelectItem>
                  <SelectItem value="Serviços">Serviços</SelectItem>
                  <SelectItem value="Tecnologia">Tecnologia</SelectItem>
                  <SelectItem value="Alimentação">Alimentação</SelectItem>
                  <SelectItem value="Construção">Construção</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <span className="text-xs font-medium text-muted-foreground">
                Porte
              </span>

              <Select
                value={porte}
                onValueChange={(value) => setPorte(value ?? "todos")}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Todos os portes" />
                </SelectTrigger>

                <SelectContent>
                  <SelectItem value="todos">Todos os portes</SelectItem>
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
                onValueChange={(value) => setFormato(value ?? "csv")}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Formato" />
                </SelectTrigger>

                <SelectContent>
                  <SelectItem value="csv">CSV</SelectItem>

                  <SelectItem value="pdf" disabled>
                    PDF — em breve
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex justify-end gap-3 border-t pt-4">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>

            <Button onClick={gerarRelatorio}>
              <Download className="size-4" />
              Gerar relatório
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
