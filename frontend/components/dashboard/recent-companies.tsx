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

import { empresasMock } from "@/mocks/empresas.mock";

export function RecentCompanies() {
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
              {empresasMock.slice(0, 5).map((empresa) => (
                <TableRow key={empresa.id}>
                  <TableCell className="font-medium">
                    {empresa.razaoSocial}
                  </TableCell>

                  <TableCell>{empresa.municipio}</TableCell>

                  <TableCell>{empresa.setor}</TableCell>

                  <TableCell>
                    <Badge
                      variant={empresa.porte === "ME" ? "secondary" : "outline"}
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
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
