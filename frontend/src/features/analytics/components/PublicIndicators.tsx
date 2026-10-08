"use client";
import type { UseQueryResult } from "@tanstack/react-query";
import { Landmark, Percent, Wallet } from "lucide-react";
import { sizeTotals, type SizeRecord } from "../public-contracts";
import { currency } from "@/shared/config/product";
export function PublicIndicators({
  values,
  companies,
  detailed = false,
}: {
  values: UseQueryResult<SizeRecord[], Error>;
  companies: UseQueryResult<SizeRecord[], Error>;
  detailed?: boolean;
}) {
  const totals = values.data ? sizeTotals(values.data) : null;
  const counts = companies.data ? sizeTotals(companies.data) : null;
  const cards = [
    {
      title: "Valor total empenhado",
      value: totals?.total != null ? currency(totals.total) : null,
      description: "Despesa empenhada no recorte",
      query: values,
      icon: Landmark,
    },
    {
      title: detailed ? "Participação de empresas ME + EPP" : "Percentual MPE",
      value:
        counts?.percent != null
          ? counts.percent.toLocaleString("pt-BR", {
              maximumFractionDigits: 1,
            }) + "%"
          : null,
      description: detailed
        ? "Quantidade de ME + EPP ÷ total de empresas vencedoras"
        : "ME + EPP entre as empresas vencedoras",
      query: companies,
      icon: Percent,
    },
    {
      title: "Valor empenhado para ME + EPP",
      value: totals?.mpe != null ? currency(totals.mpe) : null,
      description:
        totals?.percent != null
          ? totals.percent.toLocaleString("pt-BR", {
              maximumFractionDigits: 1,
            }) + "% do valor total"
          : "Participação financeira das MPEs",
      query: values,
      icon: Wallet,
    },
  ];
  return (
    <section
      className="grid gap-3 md:grid-cols-3"
      aria-label="Indicadores principais"
    >
      {cards.map((card) => (
        <article key={card.title} className="panel min-w-0 p-5">
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-sm text-slate-600">{card.title}</h2>
            <card.icon size={17} className="shrink-0 text-slate-400" />
          </div>
          {card.query.isPending ? (
            <div
              role="status"
              aria-label={"Carregando " + card.title}
              className="my-5 h-8 animate-pulse bg-slate-100"
            />
          ) : (
            <p className="my-4 break-words text-[clamp(22px,2.1vw,30px)] font-semibold tracking-tight tabular-nums">
              {card.query.isError
                ? "Indisponível"
                : card.query.data?.length === 0
                  ? "Sem dados"
                  : (card.value ?? "Sem dados")}
            </p>
          )}
          <p className="text-xs leading-5 text-slate-500">{card.description}</p>
        </article>
      ))}
    </section>
  );
}
