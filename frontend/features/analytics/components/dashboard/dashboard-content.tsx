"use client";

import { Building2, ChartNoAxesCombined, Landmark, Percent, Settings } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { MetricCard } from "@/components/shared/metric-card";

import { buscarIndicadores } from "@/features/analytics/services/analise.service";
import type { IndicadoresPorte } from "@/features/analytics/types/indicadores";
import { formatarCentavos, formatarPercentual } from "@/lib/money";

export function DashboardContent() {
  const [indicadores, setIndicadores] = useState<IndicadoresPorte | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    let ativo = true;

    buscarIndicadores({})
      .then((resultado) => {
        if (ativo) setIndicadores(resultado);
      })
      .catch((error: unknown) => {
        console.error("Erro ao carregar visão geral:", error);
        if (ativo) setErro("Não foi possível carregar a visão geral agora.");
      })
      .finally(() => {
        if (ativo) setCarregando(false);
      });

    return () => {
      ativo = false;
    };
  }, []);

  return (
    <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Visão geral</h1>

        <p className="mt-1 text-sm text-muted-foreground">
          Panorama das compras públicas consideradas. Para filtrar por município e
          período, use a página de Análises.
        </p>
      </div>

      {erro ? (
        <p className="text-sm text-destructive">{erro}</p>
      ) : carregando ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, indice) => (
            <Skeleton key={indice} className="h-28 w-full rounded-xl" />
          ))}
        </div>
      ) : indicadores ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <MetricCard
            titulo="Total de empresas"
            valor={indicadores.totalEmpresas.toLocaleString("pt-BR")}
            descricao="participantes das compras consideradas"
            icon={Landmark}
          />

          <MetricCard
            titulo="Participação de MPE"
            valor={formatarPercentual(indicadores.percentualMeEpp)}
            descricao="ME + EPP, em número de empresas"
            icon={Building2}
          />

          <MetricCard
            titulo="Participação de Microempresa"
            valor={formatarPercentual(indicadores.percentualMe)}
            descricao="percentual isolado"
            icon={Percent}
          />

          <MetricCard
            titulo="Valor total das compras"
            valor={formatarCentavos(indicadores.valorTotalCentavos)}
            descricao={`${formatarPercentual(indicadores.percentualValorMeEpp)} para ME + EPP`}
            icon={ChartNoAxesCombined}
          />
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Explorar análises</CardTitle>
          </CardHeader>

          <CardContent className="flex flex-col gap-3">
            <p className="text-sm text-muted-foreground">
              Filtre por município e período, e exporte os resultados em Excel.
            </p>

            <Button render={<Link href="/analises" />} className="w-fit gap-2">
              <ChartNoAxesCombined className="size-4" />
              Ir para Análises
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Configurações</CardTitle>
          </CardHeader>

          <CardContent className="flex flex-col gap-3">
            <p className="text-sm text-muted-foreground">
              Ajuste preferências da sua conta e de notificações.
            </p>

            <Button
              render={<Link href="/configuracoes" />}
              variant="outline"
              className="w-fit gap-2"
            >
              <Settings className="size-4" />
              Abrir configurações
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
