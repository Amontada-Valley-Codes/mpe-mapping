"use client";
import Link from "next/link";
import { Bookmark } from "lucide-react";
import { Lead } from "@/features/analytics/components/gestor/ui";
import { useOpportunities, useSaved } from "../hooks";
import { brl, deadline, fullDate, monthShort, place } from "../format";
import type { Opportunity } from "../types";
import { OpportunityTitle } from "./OpportunityCard";
import { FollowedTimeline } from "./FollowedTimeline";

type Group = "semana" | "depois" | "encerradas";
const GROUPS: { key: Group; title: string }[] = [
  { key: "semana", title: "Prazo nesta semana" },
  { key: "depois", title: "Próximas" },
  { key: "encerradas", title: "Encerradas" },
];

function groupOf(o: Opportunity): Group {
  const d = deadline(o);
  if (d.closed) return "encerradas";
  return d.days <= 7 ? "semana" : "depois";
}

function Row({ o, onRemove, pending }: { o: Opportunity; onRemove: () => void; pending: boolean }) {
  const d = deadline(o);
  const group = groupOf(o);
  return (
    <li
      className={`flex flex-col gap-4 rounded-2xl border border-line bg-white p-4 sm:flex-row sm:items-center sm:gap-5 md:p-5 ${d.closed ? "opacity-80" : ""}`}
    >
      <div
        aria-hidden
        className={`flex size-16 shrink-0 flex-col items-center justify-center rounded-xl leading-none ${d.closed ? "bg-[#f0f3f6] text-[#5e7a90]" : group === "semana" ? "bg-warning-tint text-warning" : "bg-[#eef2f6] text-ink"}`}
      >
        <span className="text-2xl font-extrabold tabular-nums">{o.opening.slice(8, 10)}</span>
        <span className="mt-1 text-sm font-semibold">{monthShort(o.opening)}</span>
      </div>
      <div className="min-w-0 flex-1">
        <p
          className={`text-[15px] font-bold ${d.closed ? "text-muted-foreground" : group === "semana" ? "text-warning" : "text-success"}`}
        >
          {d.closed
            ? `Encerrada em ${fullDate(o.opening)}`
            : `Propostas até ${fullDate(o.opening)} · ${d.days === 0 ? "hoje" : d.days === 1 ? "amanhã" : `em ${d.days} dias`}`}
        </p>
        <OpportunityTitle o={o} className="mt-0.5 text-[17px] leading-snug font-bold" />
        <p className="text-[15px] text-muted-foreground">
          {[o.modality, o.agency, place(o)].filter(Boolean).join(" · ")}
          {o.value > 0 && (
            <>
              {" · "}
              <span className="tabular-nums">{brl(o.value)}</span>
            </>
          )}
        </p>
      </div>
      <button
        type="button"
        disabled={pending}
        onClick={onRemove}
        aria-label={`Deixar de acompanhar: ${o.title}`}
        className="inline-flex min-h-11 shrink-0 items-center gap-2 self-start rounded-lg border border-input bg-white px-4 text-[15px] font-semibold text-ink hover:border-ink hover:bg-canvas disabled:opacity-60 sm:self-center"
      >
        <Bookmark size={18} aria-hidden />
        Deixar de acompanhar
      </button>
    </li>
  );
}

export function Followed() {
  const query = useOpportunities();
  const { saved, toggle, pending } = useSaved();
  const list = (query.data ?? [])
    .filter((o) => saved.includes(o.id))
    .sort((a, b) => a.opening.localeCompare(b.opening));
  const open = list.filter((o) => !deadline(o).closed);
  const thisWeek = list.filter((o) => groupOf(o) === "semana").length;

  return (
    <div className="grid gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-[28px] leading-tight font-extrabold tracking-[-0.02em] md:text-[30px]">
          Acompanhadas
        </h1>
        {query.isSuccess && list.length > 0 && (
          <Lead>
            {open.length === 0
              ? "Nenhuma oportunidade aberta sendo acompanhada."
              : `Você acompanha ${open.length} ${open.length === 1 ? "oportunidade aberta" : "oportunidades abertas"}.`}
            {thisWeek > 0 &&
              ` ${thisWeek === 1 ? "Uma tem" : `${thisWeek} têm`} prazo nesta semana.`}
          </Lead>
        )}
      </header>

      {query.isPending ? (
        <div className="grid gap-3" role="status" aria-label="Carregando acompanhadas">
          {[1, 2].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl bg-white" />
          ))}
        </div>
      ) : query.isError ? (
        <div role="alert" className="rounded-2xl border border-line bg-white p-6 text-[15px]">
          <p className="font-semibold">Não foi possível carregar as oportunidades acompanhadas.</p>
          <button type="button" className="ds-btn ds-btn-outline mt-4" onClick={() => void query.refetch()}>
            Tentar novamente
          </button>
        </div>
      ) : list.length === 0 ? (
        <div className="flex flex-col items-start gap-3 rounded-2xl border border-line bg-white p-6 md:p-8">
          <Bookmark size={28} aria-hidden className="text-muted-foreground" />
          <h2 className="text-lg font-bold">Você não acompanha nenhuma oportunidade</h2>
          <p className="max-w-xl text-[15px] text-muted-foreground">
            Use o botão “Acompanhar” numa oportunidade para ver os prazos dela aqui, em ordem.
          </p>
          <Link href="/empresa/oportunidades" className="ds-btn ds-btn-primary">
            Ver oportunidades
          </Link>
        </div>
      ) : (
        <>
        {open.length > 0 && <FollowedTimeline items={open} />}
        {GROUPS.map((g) => {
          const items = list.filter((o) => groupOf(o) === g.key);
          if (!items.length) return null;
          return (
            <section key={g.key} aria-labelledby={`g-${g.key}`} className="flex flex-col gap-3">
              <h2 id={`g-${g.key}`} className="text-xl font-bold">
                {g.title} <span className="font-semibold text-muted-foreground">({items.length})</span>
              </h2>
              <ul className="flex flex-col gap-3">
                {items.map((o) => (
                  <Row key={o.id} o={o} pending={pending} onRemove={() => toggle(o.id)} />
                ))}
              </ul>
            </section>
          );
        })}
        </>
      )}
    </div>
  );
}
