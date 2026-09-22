"use client";

import {
  ArrowLeft,
  Building2,
  CalendarDays,
  CheckCircle2,
  FileText,
  Landmark,
  MapPin,
  MessageSquareText,
  ScrollText,
  WalletCards,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

import type { Edital } from "@/features/opportunities/types/edital";
import { ROTULO_CAMADA_CORRESPONDENCIA } from "@/features/opportunities/types/edital";

type EditalDetailsProps = {
  edital: Edital;
  onVoltar?: () => void;
};

function getStatusVariant(status: string) {
  if (status === "Aberto") {
    return "default";
  }

  if (status === "Encerrado") {
    return "secondary";
  }

  return "outline";
}

export function EditalDetails({ edital, onVoltar }: EditalDetailsProps) {
  return (
    <div className="flex flex-col gap-6">
      {/* CABEÇALHO DA PÁGINA */}
      <div className="flex flex-col gap-4">
        <div>
          <Button
            variant="ghost"
            size="sm"
            className="-ml-2 w-fit"
            onClick={onVoltar}
          >
            <ArrowLeft className="size-4" />
            Voltar para oportunidades
          </Button>
        </div>

        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            Detalhes do edital
          </h1>

          <p className="mt-1 text-sm text-muted-foreground">
            Informações completas da oportunidade de compra pública selecionada.
          </p>
        </div>
      </div>

      {/* IDENTIFICAÇÃO DO EDITAL */}
      <Card>
        <CardContent className="p-5">
          <div className="flex items-start gap-4">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <FileText className="size-5" />
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-semibold tracking-tight">
                  {edital.titulo}
                </h2>

                <Badge variant={getStatusVariant(edital.status)}>
                  {edital.status}
                </Badge>
              </div>

              <div className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
                <Landmark className="size-4 shrink-0" />

                <span>{edital.orgao}</span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* DESCRIÇÃO */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Descrição</CardTitle>
        </CardHeader>

        <CardContent>
          <div className="rounded-xl border bg-muted/20 p-4">
            <p className="text-sm leading-6 text-muted-foreground">
              {edital.descricao}
            </p>
          </div>
        </CardContent>
      </Card>

      {/* OBJETO */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Objeto da contratação</CardTitle>
        </CardHeader>

        <CardContent>
          <div className="rounded-xl border p-4">
            <div className="flex gap-3">
              <ScrollText className="mt-0.5 size-5 shrink-0 text-primary" />

              <p className="text-sm leading-6">{edital.objeto}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* CORRESPONDÊNCIA */}
      {edital.camadaCorrespondencia &&
      edital.confiancaCorrespondencia !== undefined ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Como esta oportunidade foi encontrada
            </CardTitle>
          </CardHeader>

          <CardContent>
            <div className="flex flex-wrap items-center gap-3 rounded-xl border p-4">
              <Badge variant="outline">
                Camada:{" "}
                {ROTULO_CAMADA_CORRESPONDENCIA[edital.camadaCorrespondencia]}
              </Badge>

              <span className="text-sm text-muted-foreground">
                Confiança da correspondência: {edital.confiancaCorrespondencia}%
              </span>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* INFORMAÇÕES GERAIS */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Informações gerais</CardTitle>
        </CardHeader>

        <CardContent>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border p-4">
              <p className="text-xs text-muted-foreground">Município</p>

              <div className="mt-2 flex items-center gap-2">
                <MapPin className="size-4 text-primary" />

                <span className="text-sm font-medium">{edital.municipio}</span>
              </div>
            </div>

            <div className="rounded-xl border p-4">
              <p className="text-xs text-muted-foreground">Modalidade</p>

              <div className="mt-2 flex items-center gap-2">
                <Building2 className="size-4 text-primary" />

                <span className="text-sm font-medium">{edital.modalidade}</span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* CATEGORIA */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Categoria / Natureza da despesa
          </CardTitle>
        </CardHeader>

        <CardContent>
          <div className="rounded-xl border p-4">
            <p className="text-sm font-medium">{edital.categoria}</p>
          </div>
        </CardContent>
      </Card>

      {/* INFORMAÇÕES FINANCEIRAS */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Informações financeiras</CardTitle>
        </CardHeader>

        <CardContent>
          <div className="rounded-xl border p-4">
            <div className="flex items-center gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <WalletCards className="size-5" />
              </div>

              <div>
                <p className="text-xs text-muted-foreground">Valor estimado</p>

                <p className="text-xl font-bold">
                  {edital.valorEstimado.toLocaleString("pt-BR", {
                    style: "currency",
                    currency: "BRL",
                  })}
                </p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* DATAS */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Datas</CardTitle>
        </CardHeader>

        <CardContent>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border p-4">
              <p className="text-xs text-muted-foreground">Publicado em</p>

              <div className="mt-2 flex items-center gap-2">
                <CalendarDays className="size-4 text-primary" />

                <span className="text-sm font-medium">
                  {edital.publicadoEm}
                </span>
              </div>
            </div>

            <div className="rounded-xl border p-4">
              <p className="text-xs text-muted-foreground">Prazo</p>

              <div className="mt-2 flex items-center gap-2">
                <CalendarDays className="size-4 text-primary" />

                <span className="text-sm font-medium">
                  {edital.prazoEntrega}
                </span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* REQUISITOS */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Requisitos para participação
          </CardTitle>
        </CardHeader>

        <CardContent>
          <div className="rounded-xl border p-4">
            <div className="space-y-3">
              {edital.requisitos.map((requisito) => (
                <div key={requisito} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />

                  <span className="text-sm">{requisito}</span>
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* DOCUMENTOS */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Documentos exigidos</CardTitle>
        </CardHeader>

        <CardContent>
          <div className="rounded-xl border p-4">
            <ul className="space-y-3">
              {edital.documentos.map((documento) => (
                <li key={documento} className="flex items-start gap-2 text-sm">
                  <FileText className="mt-0.5 size-4 shrink-0 text-primary" />

                  <span>{documento}</span>
                </li>
              ))}
            </ul>
          </div>
        </CardContent>
      </Card>

      {/* CONTATO */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Contato</CardTitle>
        </CardHeader>

        <CardContent>
          <div className="rounded-xl border p-4">
            <div className="flex items-center gap-3">
              <MessageSquareText className="size-5 shrink-0 text-primary" />

              <span className="text-sm font-medium">{edital.contato}</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* OBSERVAÇÕES */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Observações</CardTitle>
        </CardHeader>

        <CardContent>
          <div className="rounded-xl border bg-muted/30 p-4">
            <p className="text-sm leading-6 text-muted-foreground">
              {edital.observacoes}
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
