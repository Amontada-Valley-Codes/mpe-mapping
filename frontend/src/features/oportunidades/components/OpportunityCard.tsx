"use client";
import Link from "next/link";
import { ArrowRight, Bookmark } from "lucide-react";
import { brl, compatLabel, deadline, place } from "../format";
import type { Opportunity } from "../types";

/** Selo de compatibilidade (alta em verde, comum em cinza). */
export function CompatBadge({ o }: { o: Opportunity }) {
  const c = compatLabel(o);
  if (!c) return null;
  return (
    <span
      className={`inline-flex items-center rounded-full px-3 py-1 text-sm font-bold ${c.strong ? "bg-[#e7f5ee] text-[#17603f]" : "bg-[#eef2f6] text-[#22394a]"}`}
    >
      {c.text}
    </span>
  );
}

/** Botão Acompanhar / Acompanhando. */
export function FollowButton({
  saved,
  onToggle,
  pending,
  title,
}: {
  saved: boolean;
  onToggle: () => void;
  pending?: boolean;
  title: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={`${saved ? "Deixar de acompanhar" : "Acompanhar"}: ${title}`}
      disabled={pending}
      onClick={onToggle}
      className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-[10px] border px-4 text-[15px] font-semibold transition-colors disabled:opacity-60 ${saved ? "border-ink bg-ink text-white hover:bg-[#123a52]" : "border-[#a9b8c6] bg-white text-ink hover:border-ink hover:bg-canvas"}`}
    >
      <Bookmark size={18} aria-hidden fill={saved ? "currentColor" : "none"} />
      {saved ? "Acompanhando" : "Acompanhar"}
    </button>
  );
}

/** Prazo para propostas (âmbar quando faltam até 3 dias). */
export function Deadline({ o }: { o: Opportunity }) {
  const d = deadline(o);
  return (
    <span
      className={`text-[15px] ${d.urgent ? "font-bold text-[#6b4e00]" : "text-muted-foreground"}`}
    >
      {d.text}
    </span>
  );
}

/** Cartão de uma oportunidade nas listas. */
export function OpportunityCard({
  o,
  saved,
  onToggle,
  pending,
  showReason = true,
}: {
  o: Opportunity;
  saved: boolean;
  onToggle: () => void;
  pending?: boolean;
  showReason?: boolean;
}) {
  return (
    <article className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-5 md:p-6 lg:flex-row lg:items-start lg:justify-between lg:gap-8">
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <CompatBadge o={o} />
          <span className="text-sm text-muted-foreground">
            {o.number} · {o.category}
          </span>
        </div>
        <h3 className="text-lg leading-snug font-bold md:text-xl">
          <Link
            href={`/empresa/oportunidades/${o.id}`}
            className="underline-offset-4 hover:underline"
          >
            {o.title}
          </Link>
        </h3>
        <p className="text-[15px] text-muted-foreground">
          {o.agency} · {place(o)}
        </p>
        {showReason && o.reason && (
          <p className="text-[15px] text-[#22394a]">
            <strong>Por quê:</strong> {o.reason}
          </p>
        )}
      </div>
      <div className="flex shrink-0 flex-col gap-3 lg:items-end lg:text-right">
        <div>
          <p className="text-sm text-muted-foreground">Valor estimado</p>
          <p className="text-xl font-extrabold tabular-nums">{brl(o.value)}</p>
        </div>
        <Deadline o={o} />
        <div className="flex flex-wrap gap-2 lg:justify-end">
          <FollowButton saved={saved} onToggle={onToggle} pending={pending} title={o.title} />
          <Link
            href={`/empresa/oportunidades/${o.id}`}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-[10px] px-3 text-[15px] font-semibold text-ink underline-offset-4 hover:underline"
          >
            Ver detalhes
            <ArrowRight size={16} aria-hidden />
          </Link>
        </div>
      </div>
    </article>
  );
}
