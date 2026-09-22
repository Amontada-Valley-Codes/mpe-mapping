"use client";

import {
  ArrowRight,
  Building2,
  ClipboardCheckIcon,
  Clock3,
  Database,
  FileBarChart2,
  MapIcon,
  ShieldAlert,
  ShieldCheck,
  Target,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { MetricCard } from "@/components/shared/metric-card";

import { listarEmpresasCadastro } from "@/features/admin/services/empresas-admin.service";
import type { EmpresaCadastro } from "@/features/admin/types/empresa-cadastro";
import { editaisMock } from "@/features/opportunities/mocks/editais.mock";
import { formatarPercentual } from "@/lib/money";

const LINKS_RAPIDOS = [
  {
    titulo: "Fila de análise",
    descricao: "Liberar ou suspender empresas cadastradas.",
    href: "/admin/fila-analise",
    icon: ClipboardCheckIcon,
  },
  {
    titulo: "Empresas",
    descricao: "Diretório completo, com filtros por status e CNAE.",
    href: "/admin/empresas",
    icon: Building2,
  },
  {
    titulo: "Mapa",
    descricao: "Distribuição geográfica das empresas cadastradas.",
    href: "/admin/mapa",
    icon: MapIcon,
  },
  {
    titulo: "Relatórios",
    descricao: "Exportações administrativas em Excel.",
    href: "/admin/relatorios",
    icon: FileBarChart2,
  },
];

export function AdminOverviewContent() {
  const [empresas, setEmpresas] = useState<EmpresaCadastro[] | null>(null);

  useEffect(() => {
    let ativo = true;

    listarEmpresasCadastro()
      .then((resultado) => {
        if (ativo) setEmpresas(resultado);
      })
      .catch(() => {
        if (ativo) setEmpresas([]);
      });

    return () => {
      ativo = false;
    };
  }, []);

  const pendentes = empresas?.filter((e) => e.status === "PENDENTE") ?? [];
  const liberadas = empresas?.filter((e) => e.status === "LIBERADO").length ?? 0;
  const suspensas = empresas?.filter((e) => e.status === "SUSPENSO").length ?? 0;

  const oportunidadesAbertas = editaisMock.filter(
    (edital) => edital.status === "Aberto",
  );

  const confiancaMedia =
    oportunidadesAbertas.length > 0
      ? oportunidadesAbertas.reduce(
          (soma, edital) => soma + (edital.confiancaCorrespondencia ?? 0),
          0,
        ) / oportunidadesAbertas.length
      : 0;

  return (
    <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Administração</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Visão geral de acessos, curadoria de empresas cadastradas e status da ingestão de
          dados.
        </p>
      </div>

      {empresas === null ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
          {Array.from({ length: 5 }).map((_, indice) => (
            <Skeleton key={indice} className="h-28 w-full rounded-xl" />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
          <MetricCard
            titulo="Empresas pendentes"
            valor={String(pendentes.length)}
            descricao="aguardando decisão administrativa"
            icon={Clock3}
          />

          <MetricCard
            titulo="Empresas liberadas"
            valor={String(liberadas)}
            descricao="com acesso ativo às oportunidades"
            icon={ShieldCheck}
          />

          <MetricCard
            titulo="Empresas suspensas"
            valor={String(suspensas)}
            descricao="acesso bloqueado por decisão administrativa"
            icon={ShieldAlert}
          />

          <MetricCard
            titulo="Oportunidades no radar"
            valor={String(oportunidadesAbertas.length)}
            descricao="editais abertos compatíveis com empresas cadastradas"
            icon={Target}
          />

          <MetricCard
            titulo="Status da ingestão"
            valor="Em dia"
            descricao="dado demonstrativo — sem pipeline real conectado"
            icon={Database}
          />
        </div>
      )}

      {oportunidadesAbertas.length > 0 ? (
        <p className="text-sm text-muted-foreground">
          Confiança média do matching CNAE × PNCP nas oportunidades abertas:{" "}
          <span className="font-medium text-foreground">
            {formatarPercentual(confiancaMedia, 0)}
          </span>
        </p>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {LINKS_RAPIDOS.map(({ titulo, descricao, href, icon: Icon }) => (
          <Card key={href}>
            <CardHeader className="gap-2">
              <div className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Icon className="size-4.5" />
              </div>
              <CardTitle className="text-base">{titulo}</CardTitle>
            </CardHeader>

            <CardContent className="flex flex-col gap-3">
              <p className="text-sm text-muted-foreground">{descricao}</p>

              <Button
                render={<Link href={href} />}
                variant="outline"
                size="sm"
                className="w-fit gap-1.5"
              >
                Abrir
                <ArrowRight className="size-3.5" />
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>

      <div>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold tracking-tight">
            Pendências mais recentes
          </h2>

          <Button
            render={<Link href="/admin/fila-analise" />}
            variant="ghost"
            size="sm"
            className="gap-1.5"
          >
            Ver fila completa
            <ArrowRight className="size-3.5" />
          </Button>
        </div>

        {empresas === null ? (
          <Skeleton className="h-40 w-full rounded-xl" />
        ) : pendentes.length === 0 ? (
          <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
            Nenhuma empresa aguardando decisão no momento.
          </p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {pendentes.slice(0, 3).map((empresa) => (
              <li key={empresa.id} className="rounded-xl border p-4">
                <p className="truncate font-medium">{empresa.razaoSocial}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">{empresa.cnpj}</p>
                <p className="mt-2 text-xs text-muted-foreground">
                  Enviado em {new Date(empresa.enviadoEm).toLocaleDateString("pt-BR")}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
