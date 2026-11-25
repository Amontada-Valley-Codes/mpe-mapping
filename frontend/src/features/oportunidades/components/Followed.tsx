"use client";
import { useState } from "react";
import Link from "next/link";
import { Bookmark, ChevronDown, ExternalLink } from "lucide-react";
import { Lead } from "@/features/analytics/components/gestor/ui";
import { useOpportunities, useSaved } from "../hooks";
import { brl, deadline, fullDate, monthShort, place } from "../format";
import { paginaPncp } from "../pncp";
import type { Opportunity } from "../types";
import { OpportunityTitle } from "./OpportunityCard";
import { FollowedTimeline } from "./FollowedTimeline";

type Group = "semana" | "depois" | "encerradas";
const ABERTAS: { key: Exclude<Group, "encerradas">; title: string }[] = [
  { key: "semana", title: "Prazo nesta semana" },
  { key: "depois", title: "Próximas" },
];

function groupOf(o: Opportunity): Group {
  const d = deadline(o);
  if (d.closed) return "encerradas";
  return d.days <= 7 ? "semana" : "depois";
}

const quando = (dias: number) =>
  dias === 0 ? "vence hoje" : dias === 1 ? "vence amanhã" : `em ${dias} dias`;

const botaoRemover =
  "inline-flex min-h-11 shrink-0 items-center gap-2 self-start rounded-lg border border-input bg-white px-4 text-[15px] font-semibold text-ink hover:border-ink hover:bg-canvas disabled:opacity-60 sm:self-center";

/** Uma oportunidade aberta: data em destaque, prazo, título e onde. */
function Row({ o, onRemove, pending }: { o: Opportunity; onRemove: () => void; pending: boolean }) {
  const d = deadline(o);
  const semana = groupOf(o) === "semana";
  // Até 3 dias: o prazo ganha cor de alerta, além do texto.
  const tom = d.urgent ? "text-danger" : semana ? "text-warning" : "text-success";
  const caixa = d.urgent
    ? "bg-danger-tint text-danger"
    : semana
      ? "bg-warning-tint text-warning"
      : "bg-[#eef2f6] text-ink";
  return (
    <li className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-4 sm:flex-row sm:items-center sm:gap-5 md:p-5">
      <div
        aria-hidden
        className={`flex size-16 shrink-0 flex-col items-center justify-center rounded-xl leading-none ${caixa}`}
      >
        <span className="text-2xl font-extrabold tabular-nums">{o.opening.slice(8, 10)}</span>
        <span className="mt-1 text-sm font-semibold">{monthShort(o.opening)}</span>
      </div>
      <div className="min-w-0 flex-1">
        <p className={`text-[15px] font-bold ${tom}`}>
          Propostas até {fullDate(o.opening)} ·{" "}
          {d.urgent ? <span className="uppercase">{quando(d.days)}</span> : quando(d.days)}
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
        className={botaoRemover}
      >
        <Bookmark size={18} aria-hidden />
        Deixar de acompanhar
      </button>
    </li>
  );
}

/** Encerrada: uma linha só, sem a data em destaque. */
function LinhaEncerrada({ o, onRemove, pending }: { o: Opportunity; onRemove: () => void; pending: boolean }) {
  return (
    <li className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:gap-4">
      <div className="min-w-0 flex-1">
        <OpportunityTitle o={o} className="text-[15px] leading-snug font-semibold text-ink-2" />
        <p className="text-sm text-muted-foreground">
          Encerrada em {fullDate(o.opening)} · {[o.agency, place(o)].filter(Boolean).join(" · ")}
        </p>
      </div>
      <button
        type="button"
        disabled={pending}
        onClick={onRemove}
        aria-label={`Deixar de acompanhar: ${o.title}`}
        className="self-start text-sm font-semibold text-ink-2 underline underline-offset-4 hover:text-ink disabled:opacity-60 sm:self-center"
      >
        Deixar de acompanhar
      </button>
    </li>
  );
}

export function Followed() {
  const query = useOpportunities();
  const { saved, toggle, removerVarias, pending } = useSaved();
  const [verEncerradas, setVerEncerradas] = useState(false);
  const list = (query.data ?? [])
    .filter((o) => saved.includes(o.id))
    .sort((a, b) => a.opening.localeCompare(b.opening));
  const open = list.filter((o) => !deadline(o).closed);
  const encerradas = list
    .filter((o) => deadline(o).closed)
    .sort((a, b) => b.opening.localeCompare(a.opening));
  const thisWeek = list.filter((o) => groupOf(o) === "semana").length;
  // Acompanhadas que não estão na lista lida (publicadas há mais de 90 dias, por exemplo):
  // a marcação continua salva, então elas aparecem, só sem os detalhes.
  const conhecidas = new Set(list.map((o) => o.id));
  // Só números do PNCP: marcações antigas das licitações fictícias não viram linha.
  const semDetalhe = query.isSuccess
    ? saved.filter((id) => !conhecidas.has(id) && /^\d{14}-\d+-\d+\/\d{4}$/.test(id))
    : [];
  const total = list.length + semDetalhe.length;

  return (
    <div className="grid gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-[28px] leading-tight font-extrabold tracking-[-0.02em] md:text-[30px]">
          Acompanhadas
        </h1>
        {query.isSuccess && total > 0 && (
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
      ) : total === 0 ? (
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
          {ABERTAS.map((g) => {
            const items = open.filter((o) => groupOf(o) === g.key);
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

          {semDetalhe.length > 0 && (
            <section aria-labelledby="g-sem-detalhe" className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-4 md:p-5">
              <div>
                <h2 id="g-sem-detalhe" className="text-xl font-bold">
                  Sem detalhes no momento{" "}
                  <span className="font-semibold text-muted-foreground">({semDetalhe.length})</span>
                </h2>
                <p className="text-[15px] text-muted-foreground">
                  Publicadas há mais de 90 dias: continuam acompanhadas, mas os detalhes não
                  estão na lista recente. Confira no PNCP.
                </p>
              </div>
              <ul className="divide-y divide-line-soft">
                {semDetalhe.map((id) => {
                  const link = paginaPncp(id);
                  return (
                    <li key={id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                      <span className="text-[15px] font-semibold tabular-nums">{id}</span>
                      <span className="flex items-center gap-4">
                        {link && (
                          <a
                            href={link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-sm font-semibold text-ink-2 underline underline-offset-4 hover:text-ink"
                          >
                            Ver no PNCP
                            <ExternalLink size={13} aria-hidden />
                            <span className="sr-only">(abre em nova aba)</span>
                          </a>
                        )}
                        <button
                          type="button"
                          disabled={pending}
                          onClick={() => toggle(id)}
                          aria-label={`Deixar de acompanhar: ${id}`}
                          className="text-sm font-semibold text-ink-2 underline underline-offset-4 hover:text-ink disabled:opacity-60"
                        >
                          Deixar de acompanhar
                        </button>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {encerradas.length > 0 && (
            <section aria-labelledby="g-encerradas" className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-4 md:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 id="g-encerradas" className="text-xl font-bold">
                  <button
                    type="button"
                    aria-expanded={verEncerradas}
                    aria-controls="lista-encerradas"
                    onClick={() => setVerEncerradas((v) => !v)}
                    className="inline-flex items-center gap-2 hover:text-primary"
                  >
                    <ChevronDown
                      size={20}
                      aria-hidden
                      className={`transition-transform motion-reduce:transition-none ${verEncerradas ? "" : "-rotate-90"}`}
                    />
                    Encerradas{" "}
                    <span className="font-semibold text-muted-foreground">({encerradas.length})</span>
                  </button>
                </h2>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => removerVarias(encerradas.map((o) => o.id))}
                  className={botaoRemover}
                >
                  <Bookmark size={18} aria-hidden />
                  {encerradas.length === 1 ? "Deixar de acompanhar" : "Deixar de acompanhar todas"}
                </button>
              </div>
              {verEncerradas && (
                <ul id="lista-encerradas" className="divide-y divide-line-soft">
                  {encerradas.map((o) => (
                    <LinhaEncerrada key={o.id} o={o} pending={pending} onRemove={() => toggle(o.id)} />
                  ))}
                </ul>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}
