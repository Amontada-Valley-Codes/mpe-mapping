"use client";
import Link from "next/link";
import { ArrowUpRight, Bookmark, MapPin } from "lucide-react";
import type { Opportunity } from "../types";
import { currency, dateLabel } from "@/shared/config/product";
import { useSaved } from "../hooks";
export function OpportunityRow({
  opportunity: o,
  compact = false,
}: {
  opportunity: Opportunity;
  compact?: boolean;
}) {
  const { saved, toggle, pending } = useSaved();
  return (
    <article className="opportunity-row">
      <div className="opportunity-signal" data-compatible={!!o.compatibility} />
      <div className="min-w-0 flex-1">
        <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-[10px]">
          <span className="font-mono text-slate-400">{o.number}</span>
          <span className="text-slate-400">/</span>
          <span className="uppercase tracking-wider text-slate-500">
            {o.category}
          </span>
          {o.compatibility && (
            <span className="compatibility">
              <span />
              {o.compatibility === "Alta"
                ? "Alta compatibilidade"
                : "Compatível com seu perfil"}
            </span>
          )}
        </div>
        <Link
          href={`/empresa/oportunidades/${o.id}`}
          className="group flex items-start justify-between gap-3 text-base font-medium leading-6 text-[#10344a] hover:text-blue-600"
        >
          {o.title}
          <ArrowUpRight
            className="shrink-0 text-slate-400 group-hover:text-blue-600"
            size={17}
          />
        </Link>
        <p className="mt-2 text-xs text-slate-500">{o.agency}</p>
        <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3 text-xs">
          <span className="flex items-center gap-1.5 text-slate-500">
            <MapPin size={12} />
            {o.city} / {o.state}
          </span>
          <span>
            <span className="text-slate-400">Abertura </span>
            {dateLabel(o.opening)}
          </span>
          <span className="font-semibold text-slate-700">
            {currency(o.value)}
          </span>
          {!compact && (
            <span
              className={
                o.status === "Aberta" ? "text-emerald-700" : "text-slate-500"
              }
            >
              {o.status}
            </span>
          )}
        </div>
      </div>
      <button
        disabled={pending}
        onClick={() => toggle(o.id)}
        aria-label={
          saved.includes(o.id)
            ? `Deixar de acompanhar ${o.title}`
            : `Acompanhar ${o.title}`
        }
        aria-pressed={saved.includes(o.id)}
        className="ml-3 flex size-8 shrink-0 items-center justify-center rounded text-slate-400 hover:bg-blue-50 hover:text-blue-600 disabled:opacity-40"
      >
        <Bookmark
          size={17}
          fill={saved.includes(o.id) ? "currentColor" : "none"}
          className={saved.includes(o.id) ? "text-blue-600" : ""}
        />
      </button>
    </article>
  );
}
