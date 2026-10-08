
"use client";

import type { UseQueryResult } from "@tanstack/react-query";
import {
  type SizeRecord,
  selectSizeValue,
} from "../public-contracts";
import { currency } from "@/shared/config/product";
import { Building2, Landmark, Store } from "lucide-react";

type Props = {
  values?: UseQueryResult<SizeRecord[], Error>;
  companies?: UseQueryResult<SizeRecord[], Error>;
  expense?: UseQueryResult<number | null, Error>;
};

export function PublicIndicators({
  companies,
  expense,
}: Props) {
  const cards = [
    {
      title: "Valor total empenhado",
      value:
        expense?.data == null
          ? null
          : currency(expense.data),
      query: expense,
      description: "Despesas empenhadas no período selecionado.",
      icon: Landmark,
    },
    {
      title: "Microempresas vencedoras",
      value: companies?.data
        ? selectSizeValue(companies.data, "ME")?.toLocaleString("pt-BR") ?? null
        : null,
      query: companies,
      description: "Quantidade de empresas classificadas como ME.",
      icon: Store,
    },
    {
      title: "Empresas de pequeno porte",
      value: companies?.data
        ? selectSizeValue(companies.data, "EPP")?.toLocaleString("pt-BR") ?? null
        : null,
      query: companies,
      description: "Quantidade de empresas classificadas como EPP.",
      icon: Building2,
    },
  ];

  return (
    <section
      aria-label="Indicadores principais"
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
              <h2 className="text-sm font-medium text-slate-600">
                {card.title}
              </h2>

              <Icon
                size={19}
                strokeWidth={1.7}
                className="shrink-0 text-slate-400"
              />
            </div>

            {card.query?.isPending ? (
              <div
                role="status"
                className="my-5 h-8 animate-pulse bg-slate-100"
              />
            ) : (
              <p className="my-4 break-words text-[clamp(22px,2.1vw,30px)] font-semibold tracking-tight tabular-nums text-[#082638]">
                {card.query?.isError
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
