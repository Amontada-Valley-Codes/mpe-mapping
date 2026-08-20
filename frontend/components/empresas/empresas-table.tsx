"use client";

import { ArrowDown, ArrowUp, ArrowUpDown, Eye } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import type { Empresa } from "@/types/empresa";

type OrdenacaoCampo = "nome" | "municipio" | "valor";
type OrdenacaoDirecao = "asc" | "desc";

type EmpresasTableProps = {
  empresas: Empresa[];
  onVerDetalhes?: (empresa: Empresa) => void;

  ordenacaoCampo: OrdenacaoCampo;
  ordenacaoDirecao: OrdenacaoDirecao;

  onOrdenar: (campo: OrdenacaoCampo) => void;
};

export function EmpresasTable({
  empresas,
  onVerDetalhes,
  ordenacaoCampo,
  ordenacaoDirecao,
  onOrdenar,
}: EmpresasTableProps) {
  function OrdenacaoIcon({ campo }: { campo: OrdenacaoCampo }) {
    if (ordenacaoCampo !== campo) {
      return <ArrowUpDown className="size-3.5 text-muted-foreground" />;
    }

    if (ordenacaoDirecao === "asc") {
      return <ArrowUp className="size-3.5" />;
    }

    return <ArrowDown className="size-3.5" />;
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-4">
          <CardTitle className="text-base">Empresas encontradas</CardTitle>

          <span className="text-sm text-muted-foreground">
            {empresas.length}{" "}
            {empresas.length === 1
              ? "empresa nesta página"
              : "empresas nesta página"}
          </span>
        </div>
      </CardHeader>

      <CardContent>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                {/* Empresa */}
                <TableHead>
                  <button
                    type="button"
                    onClick={() => onOrdenar("nome")}
                    className="flex items-center gap-1.5 transition-colors hover:text-foreground"
                  >
                    Empresa
                    <OrdenacaoIcon campo="nome" />
                  </button>
                </TableHead>

                {/* CNPJ */}
                <TableHead>CNPJ</TableHead>

                {/* Município */}
                <TableHead>
                  <button
                    type="button"
                    onClick={() => onOrdenar("municipio")}
                    className="flex items-center gap-1.5 transition-colors hover:text-foreground"
                  >
                    Município
                    <OrdenacaoIcon campo="municipio" />
                  </button>
                </TableHead>

                {/* Setor */}
                <TableHead>Setor</TableHead>

                {/* Porte */}
                <TableHead>Porte</TableHead>

                {/* Natureza */}
                <TableHead>Natureza da despesa</TableHead>

                {/* Valor */}
                <TableHead className="text-right">
                  <button
                    type="button"
                    onClick={() => onOrdenar("valor")}
                    className="ml-auto flex items-center gap-1.5 transition-colors hover:text-foreground"
                  >
                    Valor relacionado
                    <OrdenacaoIcon campo="valor" />
                  </button>
                </TableHead>

                {/* Ações */}
                <TableHead className="w-16 text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>

            <TableBody>
              {empresas.length > 0 ? (
                empresas.map((empresa) => (
                  <TableRow key={empresa.id}>
                    {/* Empresa */}
                    <TableCell>
                      <div className="flex flex-col">
                        <span className="font-medium">
                          {empresa.nomeFantasia}
                        </span>

                        <span className="text-xs text-muted-foreground">
                          {empresa.razaoSocial}
                        </span>
                      </div>
                    </TableCell>

                    {/* CNPJ */}
                    <TableCell className="whitespace-nowrap text-muted-foreground">
                      {empresa.cnpj}
                    </TableCell>

                    {/* Município */}
                    <TableCell>{empresa.municipio}</TableCell>

                    {/* Setor */}
                    <TableCell>{empresa.setor}</TableCell>

                    {/* Porte */}
                    <TableCell>
                      <Badge
                        variant={
                          empresa.porte === "ME" ? "secondary" : "outline"
                        }
                      >
                        {empresa.porte}
                      </Badge>
                    </TableCell>

                    {/* Natureza */}
                    <TableCell
                      className="max-w-64 truncate"
                      title={empresa.naturezaDespesa}
                    >
                      {empresa.naturezaDespesa}
                    </TableCell>

                    {/* Valor */}
                    <TableCell className="whitespace-nowrap text-right font-medium">
                      {empresa.valorRelacionado.toLocaleString("pt-BR", {
                        style: "currency",
                        currency: "BRL",
                      })}
                    </TableCell>

                    {/* Ações */}
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => onVerDetalhes?.(empresa)}
                        aria-label={`Visualizar ${empresa.nomeFantasia}`}
                        title="Ver detalhes"
                      >
                        <Eye className="size-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell
                    colSpan={8}
                    className="h-32 text-center text-muted-foreground"
                  >
                    Nenhuma empresa encontrada.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
