import Link from "next/link";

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

type RecentCompaniesProps = {
  empresas: Empresa[];
};

export function RecentCompanies({ empresas }: RecentCompaniesProps) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-base">Empresas recentes</CardTitle>

        <Button
          variant="ghost"
          size="sm"
          nativeButton={false}
          render={<Link href="/empresas" />}
        >
          Ver todas as empresas
        </Button>
      </CardHeader>

      <CardContent>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Empresa</TableHead>
                <TableHead>Município</TableHead>
                <TableHead>Setor</TableHead>
                <TableHead>Porte</TableHead>
                <TableHead>Natureza da despesa</TableHead>

                <TableHead className="text-right">Valor relacionado</TableHead>
              </TableRow>
            </TableHeader>

            <TableBody>
              {empresas.length > 0 ? (
                empresas.slice(0, 5).map((empresa) => (
                  <TableRow key={empresa.id}>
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

                    <TableCell>{empresa.municipio}</TableCell>

                    <TableCell>{empresa.setor}</TableCell>

                    <TableCell>
                      <Badge
                        variant={
                          empresa.porte === "ME" ? "secondary" : "outline"
                        }
                      >
                        {empresa.porte}
                      </Badge>
                    </TableCell>

                    <TableCell className="max-w-65 truncate">
                      {empresa.naturezaDespesa}
                    </TableCell>

                    <TableCell className="text-right font-medium">
                      {empresa.valorRelacionado.toLocaleString("pt-BR", {
                        style: "currency",
                        currency: "BRL",
                      })}
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell
                    colSpan={6}
                    className="h-32 text-center text-muted-foreground"
                  >
                    Nenhuma empresa encontrada para os filtros selecionados.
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
