"use client";

import { useState } from "react";
import { Download, FileSpreadsheet, FileText, Loader2 } from "lucide-react";

import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";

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

type FormatoRelatorio = "xlsx" | "pdf";

type LinhaRelatorio = Record<string, string | number>;

export function RelatorioConfig({
  open,
  onOpenChange,
  tipoRelatorio,
}: RelatorioConfigProps) {
  const [municipio, setMunicipio] = useState("todos");
  const [setor, setSetor] = useState("todos");
  const [porte, setPorte] = useState("todos");
  const [formato, setFormato] = useState<FormatoRelatorio>("xlsx");

  const [gerando, setGerando] = useState(false);

  function obterEmpresasFiltradas() {
    return empresasMock.filter((empresa) => {
      const municipioValido =
        municipio === "todos" || empresa.municipio === municipio;

      const setorValido = setor === "todos" || empresa.setor === setor;

      const porteValido = porte === "todos" || empresa.porte === porte;

      return municipioValido && setorValido && porteValido;
    });
  }

  function obterDadosRelatorio(): LinhaRelatorio[] {
    const empresas = obterEmpresasFiltradas();

    if (tipoRelatorio === "Relatório de empresas") {
      return empresas.map((empresa) => ({
        "Nome Fantasia": empresa.nomeFantasia,
        "Razão Social": empresa.razaoSocial,
        CNPJ: empresa.cnpj,
        Município: empresa.municipio,
        Setor: empresa.setor,
        Porte: empresa.porte,
        "Natureza da Despesa": empresa.naturezaDespesa,
        "Valor Relacionado": empresa.valorRelacionado,
      }));
    }

    if (tipoRelatorio === "Relatório por municípios") {
      const agrupado = empresas.reduce<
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

      return Object.entries(agrupado).map(([nomeMunicipio, dados]) => ({
        Município: nomeMunicipio,
        Empresas: dados.quantidade,
        "Valor Relacionado": dados.valor,
      }));
    }

    if (tipoRelatorio === "Relatório por setores") {
      const agrupado = empresas.reduce<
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

      return Object.entries(agrupado).map(([nomeSetor, dados]) => ({
        Setor: nomeSetor,
        Empresas: dados.quantidade,
        "Valor Relacionado": dados.valor,
      }));
    }

    if (tipoRelatorio === "Relatório de despesas") {
      const agrupado = empresas.reduce<
        Record<
          string,
          {
            quantidade: number;
            valor: number;
          }
        >
      >((acc, empresa) => {
        const natureza = empresa.naturezaDespesa;

        if (!acc[natureza]) {
          acc[natureza] = {
            quantidade: 0,
            valor: 0,
          };
        }

        acc[natureza].quantidade += 1;
        acc[natureza].valor += empresa.valorRelacionado;

        return acc;
      }, {});

      return Object.entries(agrupado).map(([natureza, dados]) => ({
        "Natureza da Despesa": natureza,
        Empresas: dados.quantidade,
        "Valor Relacionado": dados.valor,
      }));
    }

    if (tipoRelatorio === "Relatório de editais") {
      return editaisMock
        .filter((edital) => {
          return municipio === "todos" || edital.municipio === municipio;
        })
        .map((edital) => ({
          Título: edital.titulo,
          Órgão: edital.orgao,
          Município: edital.municipio,
          Modalidade: edital.modalidade,
          Categoria: edital.categoria,
          Status: edital.status,
          "Valor Estimado": edital.valorEstimado,
          "Publicado em": edital.publicadoEm,
          Prazo: edital.prazoEntrega,
        }));
    }

    return [];
  }

  function nomeArquivo() {
    if (tipoRelatorio === "Relatório de empresas") {
      return "relatorio-empresas";
    }

    if (tipoRelatorio === "Relatório por municípios") {
      return "relatorio-municipios";
    }

    if (tipoRelatorio === "Relatório por setores") {
      return "relatorio-setores";
    }

    if (tipoRelatorio === "Relatório de despesas") {
      return "relatorio-despesas";
    }

    if (tipoRelatorio === "Relatório de editais") {
      return "relatorio-editais";
    }

    return "relatorio";
  }

  function gerarExcel(dados: LinhaRelatorio[]) {
    const worksheet = XLSX.utils.json_to_sheet(dados);

    const workbook = XLSX.utils.book_new();

    XLSX.utils.book_append_sheet(workbook, worksheet, "Relatório");

    XLSX.writeFile(workbook, `${nomeArquivo()}.xlsx`);
  }

  function formatarValorPDF(chave: string, valor: string | number) {
    if (typeof valor === "number" && chave.toLowerCase().includes("valor")) {
      return valor.toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL",
      });
    }

    return String(valor);
  }

  function gerarPDF(dados: LinhaRelatorio[]) {
    const documento = new jsPDF({
      orientation: "landscape",
    });

    documento.setFontSize(18);

    documento.text(tipoRelatorio ?? "Relatório", 14, 18);

    documento.setFontSize(9);

    documento.text(
      `Município: ${municipio === "todos" ? "Todos" : municipio}`,
      14,
      27,
    );

    documento.text(`Setor: ${setor === "todos" ? "Todos" : setor}`, 14, 33);

    documento.text(`Porte: ${porte === "todos" ? "Todos" : porte}`, 14, 39);

    if (dados.length === 0) {
      documento.setFontSize(12);

      documento.text(
        "Nenhum dado encontrado para os filtros selecionados.",
        14,
        52,
      );

      documento.save(`${nomeArquivo()}.pdf`);

      return;
    }

    const colunas = Object.keys(dados[0]);

    const linhas = dados.map((item) =>
      colunas.map((coluna) => formatarValorPDF(coluna, item[coluna])),
    );

    autoTable(documento, {
      startY: 47,
      head: [colunas],
      body: linhas,
      styles: {
        fontSize: 7,
        cellPadding: 2,
      },
      headStyles: {
        fontStyle: "bold",
      },
    });

    documento.save(`${nomeArquivo()}.pdf`);
  }

  async function gerarRelatorio() {
    if (!tipoRelatorio) {
      return;
    }

    try {
      setGerando(true);

      const dados = obterDadosRelatorio();

      if (dados.length === 0) {
        alert("Nenhum dado encontrado para os filtros selecionados.");

        return;
      }

      if (formato === "xlsx") {
        gerarExcel(dados);
      }

      if (formato === "pdf") {
        gerarPDF(dados);
      }

      onOpenChange(false);
    } catch (error) {
      console.error(error);

      alert("Não foi possível gerar o relatório.");
    } finally {
      setGerando(false);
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

          <div className="flex justify-end gap-3 border-t pt-4">
            <Button
              variant="outline"
              disabled={gerando}
              onClick={() => onOpenChange(false)}
            >
              Cancelar
            </Button>

            <Button disabled={gerando} onClick={gerarRelatorio}>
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
