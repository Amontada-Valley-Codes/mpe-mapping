
"use client";

import type { UseQueryResult } from "@tanstack/react-query";
import { Landmark, Store, Building2 } from "lucide-react";
import {
  type SizeRecord,
  selectSizeValue,
} from "../public-contracts";
import { currency } from "@/shared/config/product";

type PremiumIndicatorsProps = {
  expense: UseQueryResult<number | null, Error>;
  companies: UseQueryResult<SizeRecord[], Error>;
};

export function PremiumIndicators({
  expense,
  companies,
}: PremiumIndicatorsProps) {
  const me = companies.data
    ? selectSizeValue(companies.data, "ME")
    : null;

  const epp = companies.data
    ? selectSizeValue(companies.data, "EPP")
    : null;

  const cards = [
    {
      title: "Valor total empenhado",
      value:
        expense.data == null
          ? null
          : currency(expense.data),
      query: expense,
      description: "Despesas empenhadas no período selecionado.",
      icon: Landmark,
    },
    {
      title: "Microempresas vencedoras",
      value:
        me == null
          ? null
          : me.toLocaleString("pt-BR"),
      query: companies,
      description: "Empresas vencedoras classificadas como ME.",
      icon: Store,
    },
    {
      title: "Empresas de pequeno porte",
      value:
        epp == null
          ? null
          : epp.toLocaleString("pt-BR"),
      query: companies,
      description: "Empresas vencedoras classificadas como EPP.",
      icon: Building2,
    },
  ];

  return (
    <section
      aria-label="Indicadores gerais"
      className="grid gap-3 md:grid-cols-3"
    >
      {cards.map((card) => {
        const Icon = card.icon;

        return (
          <article
            key={card.title}
            className="panel min-w-0 p-5"
          >
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-sm text-slate-600">
                {card.title}
              </h2>

              <Icon
                size={18}
                strokeWidth={1.7}
                className="shrink-0 text-slate-400"
              />
            </div>

            {card.query.isPending ? (
              <div
                role="status"
                aria-label={`Carregando ${card.title}`}
                className="my-5 h-8 animate-pulse bg-slate-100"
              />
            ) : (
              <p className="my-4 break-words text-[clamp(22px,2.1vw,30px)] font-semibold tracking-tight tabular-nums text-[#082638]">
                {card.query.isError
                  ? "Erro ao carregar"
                  : card.value ?? "Sem dados"}
              </p>
            )}

            <p className="text-xs leading-5 text-slate-500">
              {card.description}
            </p>
          </article>
        );
      })}
    </section>
  );
}
