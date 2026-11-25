"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Bookmark } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/tooltip";
import { brl, compatLabel, deadline, place } from "../format";
import type { Opportunity } from "../types";
import { highlight, matchOpportunity, matchReason } from "../search";

/** Texto com as palavras buscadas marcadas. */
export function Highlighted({ text, term }: { text: string; term?: string }) {
  if (!term) return <>{text}</>;
  return (
    <>
      {highlight(text, term).map((p, i) =>
        p.hit ? (
          <mark key={i} className="rounded-[3px] bg-[#fff1c2] px-0.5 text-inherit">
            {p.text}
          </mark>
        ) : (
          <span key={i}>{p.text}</span>
        ),
      )}
    </>
  );
}

/** Selo de compatibilidade (alta em verde, comum em cinza). */
export function CompatBadge({ o }: { o: Opportunity }) {
  const c = compatLabel(o);
  if (!c) return null;
  return (
    <span
      className={`inline-flex items-center rounded-full px-3 py-1 text-sm font-bold ${c.strong ? "bg-success-tint text-success" : "bg-[#eef2f6] text-ink-2"}`}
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
      className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg border px-4 text-[15px] font-semibold transition-colors disabled:opacity-60 ${saved ? "border-ink bg-ink text-white hover:bg-primary-hover" : "border-input bg-white text-ink hover:border-ink hover:bg-canvas"}`}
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
      className={`text-[15px] ${d.urgent ? "font-bold text-warning" : "text-muted-foreground"}`}
    >
      {d.text}
    </span>
  );
}

/**
 * Título com link para o detalhe, em até 2 linhas: o PNCP manda o objeto
 * inteiro. Se o texto foi cortado, o mouse ou o foco mostram ele todo.
 */
export function OpportunityTitle({
  o,
  term,
  className,
}: {
  o: Opportunity;
  term?: string;
  className: string;
}) {
  const ref = useRef<HTMLHeadingElement>(null);
  const [cut, setCut] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setCut(el.scrollHeight > el.clientHeight + 1);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return (
    <Tooltip disabled={!cut}>
      <h3 ref={ref} className={`line-clamp-2 ${className}`}>
        <TooltipTrigger
          delay={200}
          render={
            <Link
              href={`/empresa/oportunidades/${encodeURIComponent(o.id)}`}
              className="hover:text-primary focus-visible:underline"
            />
          }
        >
          <Highlighted text={o.title} term={term} />
        </TooltipTrigger>
      </h3>
      <TooltipContent
        side="bottom"
        align="start"
        className="max-w-xl text-sm leading-snug font-medium"
      >
        {o.title}
      </TooltipContent>
    </Tooltip>
  );
}

/** Cartão de uma oportunidade nas listas. */
export function OpportunityCard({
  o,
  saved,
  onToggle,
  pending,
  showReason = true,
  term,
}: {
  o: Opportunity;
  saved: boolean;
  onToggle: () => void;
  pending?: boolean;
  showReason?: boolean;
  /** Palavra buscada: marca no texto e explica onde apareceu. */
  term?: string;
}) {
  const match = term ? matchOpportunity(o, term) : null;
  const found = match && term ? matchReason(match, term) : null;
  return (
    <article className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-5 md:p-6 lg:flex-row lg:items-start lg:justify-between lg:gap-8">
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <CompatBadge o={o} />
          {o.suspended && (
            <span className="inline-flex rounded-full bg-[#fff4e5] px-2.5 py-0.5 text-sm font-bold text-[#5c3a00]">
              Suspensa
            </span>
          )}
          <span className="text-sm text-muted-foreground">
            {/* O número de controle fica no detalhe: aqui não ajuda a decidir. */}
            {[o.category, o.modality, o.source && `Fonte: ${o.source}`]
              .filter(Boolean)
              .join(" · ")}
          </span>
        </div>
        <OpportunityTitle
          o={o}
          term={term}
          className="text-[17px] leading-snug font-bold"
        />
        <p className="text-[15px] text-muted-foreground">
          <Highlighted text={`${o.agency} · ${place(o)}`} term={term} />
        </p>
        {showReason && (o.reason || found) && (
          <div className="text-[15px] text-ink-2">
            <strong>Por quê:</strong>
            <ul className="mt-1 flex list-disc flex-col gap-0.5 pl-5">
              {o.reason && <li>{o.reason}</li>}
              {found && (
                <li>
                  <Highlighted text={found} term={term} />
                </li>
              )}
            </ul>
          </div>
        )}
      </div>
      <div className="flex shrink-0 flex-col gap-3 lg:items-end lg:text-right">
        <div>
          <p className="text-sm text-muted-foreground">Valor estimado</p>
          <p className="text-xl font-extrabold tabular-nums">
            {o.value ? brl(o.value) : "Não informado"}
          </p>
          {/* Por quanto a compra saiu: ajuda a calibrar a próxima proposta. */}
          {!!o.awardedValue && (
            <p className="mt-1 text-sm text-ink-2">
              Homologado:{" "}
              <strong className="tabular-nums">{brl(o.awardedValue)}</strong>
            </p>
          )}
        </div>
        <Deadline o={o} />
        <div className="flex flex-wrap gap-2 lg:justify-end">
          <FollowButton saved={saved} onToggle={onToggle} pending={pending} title={o.title} />
          {/* Link com cara de botão: leva a outra página, mas é a ação que a pessoa procura. */}
          <Link
            href={`/empresa/oportunidades/${encodeURIComponent(o.id)}`}
            className="ds-btn ds-btn-outline"
          >
            Ver detalhes
            <ArrowRight size={16} aria-hidden />
          </Link>
        </div>
      </div>
    </article>
  );
}
