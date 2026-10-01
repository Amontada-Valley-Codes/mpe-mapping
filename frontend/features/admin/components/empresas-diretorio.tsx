"use client";

import { AlertTriangle, Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import { listarEmpresasCadastro } from "@/features/admin/services/empresas-admin.service";
import type {
  EmpresaCadastro,
  StatusAcessoEmpresa,
} from "@/features/admin/types/empresa-cadastro";

const ROTULO_STATUS: Record<StatusAcessoEmpresa, string> = {
  PENDENTE: "Pendente",
  LIBERADO: "Liberado",
  SUSPENSO: "Suspenso",
};

const VARIANTE_STATUS: Record<StatusAcessoEmpresa, "outline" | "secondary" | "destructive"> = {
  PENDENTE: "outline",
  LIBERADO: "secondary",
  SUSPENSO: "destructive",
};

export function EmpresasDiretorio() {
  const [empresas, setEmpresas] = useState<EmpresaCadastro[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [busca, setBusca] = useState("");
  const [statusFiltro, setStatusFiltro] = useState<string>("todos");
  const [empresaSelecionada, setEmpresaSelecionada] = useState<EmpresaCadastro | null>(
    null,
  );

  useEffect(() => {
    let ativo = true;

    listarEmpresasCadastro()
      .then((resultado) => {
        if (ativo) setEmpresas(resultado);
      })
      .catch(() => {
        if (ativo) setErro("Não foi possível carregar o diretório de empresas.");
      });

    return () => {
      ativo = false;
    };
  }, []);

  const empresasFiltradas = useMemo(() => {
    if (!empresas) return [];

    const buscaNormalizada = busca.trim().toLowerCase();

    return empresas.filter((empresa) => {
      const combinaStatus = statusFiltro === "todos" || empresa.status === statusFiltro;

      const combinaBusca =
        buscaNormalizada.length === 0 ||
        empresa.razaoSocial.toLowerCase().includes(buscaNormalizada) ||
        empresa.cnpj.replace(/\D/g, "").includes(buscaNormalizada.replace(/\D/g, ""));

      return combinaStatus && combinaBusca;
    });
  }, [empresas, busca, statusFiltro]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 rounded-xl border bg-card p-4 sm:flex-row sm:items-end">
        <div className="flex-1 space-y-1.5">
          <label htmlFor="busca-empresa" className="text-sm font-medium">
            Buscar por razão social ou CNPJ
          </label>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="busca-empresa"
              value={busca}
              onChange={(event) => setBusca(event.target.value)}
              placeholder="Ex.: Alfa Suprimentos ou 12.345.678"
              className="pl-9"
            />
          </div>
        </div>

        <div className="w-full space-y-1.5 sm:w-52">
          <label htmlFor="filtro-status-empresa" className="text-sm font-medium">
            Status
          </label>

          <Select
            value={statusFiltro}
            onValueChange={(valor) => setStatusFiltro(valor ?? "todos")}
          >
            <SelectTrigger id="filtro-status-empresa" className="w-full">
              <SelectValue />
            </SelectTrigger>

            <SelectContent>
              <SelectItem value="todos">Todos os status</SelectItem>
              <SelectItem value="PENDENTE">Pendente</SelectItem>
              <SelectItem value="LIBERADO">Liberado</SelectItem>
              <SelectItem value="SUSPENSO">Suspenso</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {erro ? (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive"
        >
          <AlertTriangle className="size-4 shrink-0" />
          {erro}
        </div>
      ) : empresas === null ? (
        <Skeleton className="h-80 w-full rounded-xl" />
      ) : empresasFiltradas.length === 0 ? (
        <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
          Nenhuma empresa encontrada para os filtros selecionados.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Razão social</TableHead>
                <TableHead>CNPJ</TableHead>
                <TableHead>Municípios de interesse</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Enviado em</TableHead>
              </TableRow>
            </TableHeader>

            <TableBody>
              {empresasFiltradas.map((empresa) => (
                <TableRow
                  key={empresa.id}
                  className="cursor-pointer"
                  onClick={() => setEmpresaSelecionada(empresa)}
                >
                  <TableCell className="font-medium">
                    {empresa.nomeFantasia ?? empresa.razaoSocial}
                  </TableCell>
                  <TableCell className="tabular-nums">{empresa.cnpj}</TableCell>
                  <TableCell className="max-w-56 truncate">
                    {empresa.municipiosInteresse.join(", ")}
                  </TableCell>
                  <TableCell>
                    <Badge variant={VARIANTE_STATUS[empresa.status]}>
                      {ROTULO_STATUS[empresa.status]}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {new Date(empresa.enviadoEm).toLocaleDateString("pt-BR")}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Dialog
        open={Boolean(empresaSelecionada)}
        onOpenChange={(open) => {
          if (!open) setEmpresaSelecionada(null);
        }}
      >
        <DialogContent className="max-w-lg">
          {empresaSelecionada ? (
            <>
              <DialogHeader>
                <DialogTitle>{empresaSelecionada.razaoSocial}</DialogTitle>
                <DialogDescription>{empresaSelecionada.cnpj}</DialogDescription>
              </DialogHeader>

              <dl className="grid gap-3 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs font-medium text-muted-foreground">Responsável</dt>
                  <dd>{empresaSelecionada.responsavelNome}</dd>
                </div>

                <div>
                  <dt className="text-xs font-medium text-muted-foreground">E-mail</dt>
                  <dd className="break-all">{empresaSelecionada.email}</dd>
                </div>

                <div>
                  <dt className="text-xs font-medium text-muted-foreground">CNAEs</dt>
                  <dd>{empresaSelecionada.cnaes.join(", ")}</dd>
                </div>

                <div>
                  <dt className="text-xs font-medium text-muted-foreground">
                    Municípios de interesse
                  </dt>
                  <dd>{empresaSelecionada.municipiosInteresse.join(", ")}</dd>
                </div>

                <div className="sm:col-span-2">
                  <dt className="text-xs font-medium text-muted-foreground">Status atual</dt>
                  <dd>
                    <Badge variant={VARIANTE_STATUS[empresaSelecionada.status]}>
                      {ROTULO_STATUS[empresaSelecionada.status]}
                    </Badge>
                  </dd>
                </div>
              </dl>

              <div>
                <p className="mb-2 text-xs font-medium text-muted-foreground">
                  Histórico de decisões
                </p>

                {empresaSelecionada.historico.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    Nenhuma decisão administrativa registrada ainda.
                  </p>
                ) : (
                  <ul className="flex flex-col gap-2">
                    {empresaSelecionada.historico.map((decisao, indice) => (
                      <li key={indice} className="rounded-lg border p-3 text-sm">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium">
                            {decisao.decisao === "LIBERAR" ? "Liberado" : "Suspenso"}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {new Date(decisao.data).toLocaleString("pt-BR")}
                          </span>
                        </div>

                        <p className="mt-1 text-xs text-muted-foreground">
                          por {decisao.usuarioAdmin}
                        </p>

                        {decisao.justificativa ? (
                          <p className="mt-1 text-xs">{decisao.justificativa}</p>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
