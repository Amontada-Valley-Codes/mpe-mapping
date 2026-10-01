"use client";

import { AlertTriangle } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";

import { COORDENADAS_MUNICIPIOS_DEMO } from "@/features/admin/lib/coordenadas-municipios-demo";
import { listarEmpresasCadastro } from "@/features/admin/services/empresas-admin.service";
import type { EmpresaCadastro } from "@/features/admin/types/empresa-cadastro";

// Caixa delimitadora aproximada do território brasileiro, usada apenas
// para posicionar os marcadores proporcionalmente no SVG — não é um
// contorno oficial do país.
const LAT_MIN = -34;
const LAT_MAX = 6;
const LNG_MIN = -74;
const LNG_MAX = -34;

const LARGURA = 480;
const ALTURA = 440;

function projetar(lat: number, lng: number): { x: number; y: number } {
  const x = ((lng - LNG_MIN) / (LNG_MAX - LNG_MIN)) * LARGURA;
  const y = ((LAT_MAX - lat) / (LAT_MAX - LAT_MIN)) * ALTURA;

  return { x, y };
}

type PontoMunicipio = {
  municipio: string;
  lat: number;
  lng: number;
  total: number;
  pendentes: number;
  liberadas: number;
  suspensas: number;
};

function agruparPorMunicipio(empresas: EmpresaCadastro[]): PontoMunicipio[] {
  const mapa = new Map<string, PontoMunicipio>();

  for (const empresa of empresas) {
    for (const municipio of empresa.municipiosInteresse) {
      const coordenadas = COORDENADAS_MUNICIPIOS_DEMO[municipio];

      if (!coordenadas) continue;

      const atual = mapa.get(municipio) ?? {
        municipio,
        lat: coordenadas.lat,
        lng: coordenadas.lng,
        total: 0,
        pendentes: 0,
        liberadas: 0,
        suspensas: 0,
      };

      atual.total += 1;

      if (empresa.status === "PENDENTE") atual.pendentes += 1;
      if (empresa.status === "LIBERADO") atual.liberadas += 1;
      if (empresa.status === "SUSPENSO") atual.suspensas += 1;

      mapa.set(municipio, atual);
    }
  }

  return Array.from(mapa.values()).sort((a, b) => b.total - a.total);
}

export function AdminMapa() {
  const [empresas, setEmpresas] = useState<EmpresaCadastro[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    let ativo = true;

    listarEmpresasCadastro()
      .then((resultado) => {
        if (ativo) setEmpresas(resultado);
      })
      .catch(() => {
        if (ativo) setErro("Não foi possível carregar a distribuição geográfica.");
      });

    return () => {
      ativo = false;
    };
  }, []);

  const pontos = useMemo(
    () => (empresas ? agruparPorMunicipio(empresas) : []),
    [empresas],
  );

  const maiorTotal = Math.max(1, ...pontos.map((ponto) => ponto.total));

  if (erro) {
    return (
      <div
        role="alert"
        className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive"
      >
        <AlertTriangle className="size-4 shrink-0" />
        {erro}
      </div>
    );
  }

  if (empresas === null) {
    return <Skeleton className="h-[480px] w-full rounded-xl" />;
  }

  const resumoAria = pontos
    .map(
      (ponto) =>
        `${ponto.municipio}: ${ponto.total} ${ponto.total === 1 ? "empresa" : "empresas"} de interesse.`,
    )
    .join(" ");

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,480px)_1fr]">
      <div className="rounded-xl border bg-card p-4">
        <svg
          role="img"
          aria-label={`Distribuição geográfica de empresas cadastradas por município. ${resumoAria}`}
          viewBox={`0 0 ${LARGURA} ${ALTURA}`}
          className="h-auto w-full"
        >
          <title>Distribuição geográfica de empresas cadastradas</title>

          <rect
            x={0}
            y={0}
            width={LARGURA}
            height={ALTURA}
            rx={12}
            className="fill-muted/40 stroke-border"
          />

          {pontos.map((ponto) => {
            const { x, y } = projetar(ponto.lat, ponto.lng);
            const raio = 6 + (ponto.total / maiorTotal) * 14;

            return (
              <g key={ponto.municipio} aria-hidden="true">
                <circle
                  cx={x}
                  cy={y}
                  r={raio}
                  className="fill-primary/70 stroke-primary"
                  strokeWidth={1}
                />

                <text
                  x={x}
                  y={y - raio - 4}
                  textAnchor="middle"
                  fontSize={10}
                  className="fill-foreground font-medium"
                >
                  {ponto.municipio.split("/")[0]}
                </text>
              </g>
            );
          })}
        </svg>

        <p className="mt-3 text-xs text-muted-foreground">
          O tamanho do círculo é proporcional ao número de empresas com interesse naquele
          município. Posições são aproximadas, apenas para orientação visual — os números
          exatos estão na tabela ao lado.
        </p>
      </div>

      <div className="overflow-x-auto rounded-xl border">
        <Table>
          <caption className="sr-only">
            Empresas cadastradas por município de interesse, com detalhamento por status.
          </caption>

          <TableHeader>
            <TableRow>
              <TableHead>Município</TableHead>
              <TableHead className="text-right">Total</TableHead>
              <TableHead className="text-right">Pendentes</TableHead>
              <TableHead className="text-right">Liberadas</TableHead>
              <TableHead className="text-right">Suspensas</TableHead>
            </TableRow>
          </TableHeader>

          <TableBody>
            {pontos.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center text-muted-foreground">
                  Nenhum município identificado nas empresas cadastradas.
                </TableCell>
              </TableRow>
            ) : (
              pontos.map((ponto) => (
                <TableRow key={ponto.municipio}>
                  <TableCell className="font-medium">{ponto.municipio}</TableCell>
                  <TableCell className="text-right tabular-nums">{ponto.total}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {ponto.pendentes}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {ponto.liberadas}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {ponto.suspensas}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
