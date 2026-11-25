"use client";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/tooltip";
import { closingLabel, deadline, fullDate, shortDate } from "../format";
import type { Opportunity } from "../types";

/** A régua começa na semana de 7 dias atrás e mostra de 4 semanas a ~60 dias à frente. */
const DAYS_BACK = 7;
const MIN_DAYS_AHEAD = 28;
const MAX_DAYS_AHEAD = 60;

// Cores validadas com o script de paleta (daltonismo e contraste no fundo branco).
const COR = { aberta: "#0b4fb3", urgente: "#b45309" };
// Suspensa: textura, além do texto, para não depender só da cor.
const LISTRAS = "repeating-linear-gradient(135deg, #8a9bab 0 4px, #d5dee7 4px 8px)";
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

/** Meia-noite local; somar dias pelo calendário evita erro em mudança de horário. */
const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
const addDays = (t: number, n: number) => {
  const d = new Date(t);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n).getTime();
};
const dayStart = (iso: string) => {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d).getTime();
};
/** Segunda-feira da semana do dia. */
const monday = (t: number) => addDays(t, -((new Date(t).getDay() + 6) % 7));

export type TimelineRow = {
  o: Opportunity;
  /** Posição e largura da barra, em % da régua. */
  left: number;
  width: number;
  /** A barra começa antes ou termina depois da janela mostrada. */
  cutLeft: boolean;
  cutRight: boolean;
  state: "aberta" | "urgente" | "suspensa";
  /** "faltam 3 dias", "vence hoje"... */
  when: string;
};

/**
 * Monta a régua em semanas inteiras: começa na segunda-feira de 7 dias atrás e vai
 * até o prazo mais distante, com no mínimo 4 semanas e no máximo ~60 dias. Prazo
 * além disso sai pela borda (cutRight); a data exata continua escrita na linha.
 */
export function buildTimeline(items: Opportunity[], today = new Date()) {
  const now = midnight(today);
  const spans = items.map((o) => {
    const end = addDays(dayStart(o.opening), 1); // a barra cobre o dia inteiro do prazo
    const start = Math.min(dayStart(o.proposalsFrom ?? o.published), addDays(end, -1));
    return { o, start, end };
  });
  const lastEnd = Math.max(0, ...spans.map((s) => s.end));
  const target = Math.min(
    Math.max(lastEnd, addDays(now, MIN_DAYS_AHEAD)),
    addDays(now, MAX_DAYS_AHEAD),
  );
  const from = monday(addDays(now, -DAYS_BACK));
  const to = addDays(monday(target), 7);
  const pct = (t: number) => Math.min(100, Math.max(0, ((t - from) / (to - from)) * 100));

  const rows: TimelineRow[] = spans.map(({ o, start, end }) => {
    const d = deadline(o, today);
    const left = pct(start);
    return {
      o,
      left,
      width: Math.max(pct(end) - left, 0.8),
      cutLeft: start < from,
      cutRight: end > to,
      state: o.suspended ? "suspensa" : d.urgent ? "urgente" : "aberta",
      when:
        d.days === 0 ? "vence hoje" : d.days === 1 ? "vence amanhã" : `faltam ${d.days} dias`,
    };
  });

  const weeks: { left: number; label: string }[] = [];
  for (let t = from; t < to; t = addDays(t, 7))
    weeks.push({ left: pct(t), label: String(new Date(t).getDate()).padStart(2, "0") });

  const months: { left: number; width: number; label: string }[] = [];
  for (let t = from; t < to; ) {
    const d = new Date(t);
    const next = Math.min(new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime(), to);
    // O ano aparece no primeiro mês e em janeiro.
    const label =
      months.length === 0 || d.getMonth() === 0
        ? `${MESES[d.getMonth()]} ${d.getFullYear()}`
        : MESES[d.getMonth()];
    months.push({ left: pct(t), width: pct(next) - pct(t), label });
    t = next;
  }

  return {
    rows,
    weeks,
    months,
    today: { left: pct(now), width: pct(addDays(now, 1)) - pct(now) },
  };
}

/**
 * Linha do tempo (Gantt) das acompanhadas abertas: cada barra vai da abertura ao
 * fim do prazo de propostas, sobre um calendário de semanas com o dia de hoje em
 * destaque. A lista agrupada logo abaixo tem as mesmas informações em texto.
 */
export function FollowedTimeline({ items }: { items: Opportunity[] }) {
  const { rows, weeks, months, today } = buildTimeline(items);
  const states = new Set(rows.map((r) => r.state));
  const meioDeHoje = today.left + today.width / 2;
  // Uma linha vertical por semana, atrás das barras (as semanas têm a mesma largura).
  const grade = {
    backgroundImage: "linear-gradient(to right, var(--line-soft) 1px, transparent 1px)",
    backgroundSize: `${100 / weeks.length}% 100%`,
  };
  const hoje = (
    <div
      aria-hidden
      className="absolute inset-y-0 border-x border-[#b42318]/40 bg-[#b42318]/[0.06]"
      style={{ left: `${today.left}%`, width: `max(${today.width}%, 3px)` }}
    />
  );

  return (
    <section aria-labelledby="linha-do-tempo" className="rounded-2xl border border-line bg-white p-4 md:p-6">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div>
          <h2 id="linha-do-tempo" className="text-xl font-bold">
            Linha do tempo
          </h2>
          <p className="text-[15px] text-muted-foreground">
            Do início ao fim do prazo de propostas de cada oportunidade aberta.
          </p>
        </div>
        <ul aria-label="Legenda" className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-2">
          {states.has("aberta") && (
            <li className="flex items-center gap-1.5">
              <span aria-hidden className="h-2.5 w-5 rounded-sm" style={{ background: COR.aberta }} />
              Prazo aberto
            </li>
          )}
          {states.has("urgente") && (
            <li className="flex items-center gap-1.5">
              <span aria-hidden className="h-2.5 w-5 rounded-sm" style={{ background: COR.urgente }} />
              Vence em até 3 dias
            </li>
          )}
          {states.has("suspensa") && (
            <li className="flex items-center gap-1.5">
              <span aria-hidden className="h-2.5 w-5 rounded-sm" style={{ background: LISTRAS }} />
              Suspensa
            </li>
          )}
          <li className="flex items-center gap-1.5">
            <span aria-hidden className="h-3 w-3 rounded-[3px] border border-[#b42318]/40 bg-[#b42318]/10" />
            Hoje
          </li>
        </ul>
      </div>

      <div className="mt-5 overflow-hidden rounded-xl border border-line">
        {/* Cabeçalho de calendário: meses e, abaixo, o dia de início de cada semana. Abaixo de
            1280px o título vai para cima da barra, e a régua ocupa a largura toda. */}
        <div aria-hidden className="grid border-b border-line bg-canvas xl:grid-cols-[minmax(0,340px)_1fr]">
          <div className="hidden items-end border-r border-line px-4 pb-1.5 text-sm font-semibold text-muted-foreground xl:flex">
            Oportunidade
          </div>
          <div>
            <div className="relative h-7 border-b border-line">
              {months.map((m) => (
                <span
                  key={m.left}
                  className="absolute inset-y-0 flex items-center justify-center truncate border-l border-line px-1 text-sm font-semibold text-ink first:border-l-0"
                  style={{ left: `${m.left}%`, width: `${m.width}%` }}
                >
                  {m.width > 4 ? m.label : ""}
                </span>
              ))}
            </div>
            <div className="relative h-6 text-xs text-muted-foreground tabular-nums" style={grade}>
              {hoje}
              {weeks.map((w) =>
                Math.abs(w.left + 1.5 - meioDeHoje) < 3.5 ? null : (
                  <span key={w.left} className="absolute top-1 pl-1" style={{ left: `${w.left}%` }}>
                    {w.label}
                  </span>
                ),
              )}
              <span
                className="absolute z-10 -translate-x-1/2 rounded-full bg-[#b42318] px-1.5 text-[11px] leading-4 font-bold text-white"
                style={{ left: `${today.left + today.width / 2}%`, top: 4 }}
              >
                Hoje
              </span>
            </div>
          </div>
        </div>

        <ul className="divide-y divide-line-soft">
          {rows.map((r) => (
            <li key={r.o.id} className="grid xl:grid-cols-[minmax(0,340px)_1fr]">
              <div className="min-w-0 px-4 pt-3 xl:border-r xl:border-line xl:py-2.5">
                <Link
                  href={`/empresa/oportunidades/${encodeURIComponent(r.o.id)}`}
                  className="block truncate text-[15px] font-semibold text-ink hover:text-primary focus-visible:underline"
                  title={r.o.title}
                >
                  {r.o.title}
                </Link>
                <p className="text-sm text-muted-foreground tabular-nums">
                  {r.state === "suspensa" ? "Suspensa · " : ""}
                  até {closingLabel(r.o)} ·{" "}
                  <span className={r.state === "urgente" ? "font-bold text-warning" : ""}>{r.when}</span>
                </p>
              </div>
              <div className="relative h-10 xl:h-auto xl:min-h-14" style={grade}>
                {hoje}
                <Tooltip>
                  <TooltipTrigger
                    delay={100}
                    render={
                      <span
                        className={`absolute top-1/2 h-4 -translate-y-1/2 ${r.cutLeft ? "rounded-l-none" : "rounded-l-[5px]"} ${r.cutRight ? "rounded-r-none" : "rounded-r-[5px]"}`}
                        style={{
                          left: `${r.left}%`,
                          width: `${r.width}%`,
                          background: r.state === "suspensa" ? LISTRAS : COR[r.state],
                        }}
                      />
                    }
                  />
                  <TooltipContent side="top" className="text-sm">
                    Propostas de {fullDate(r.o.proposalsFrom ?? r.o.published)} até {closingLabel(r.o)}
                  </TooltipContent>
                </Tooltip>
                {/* Começo antes da janela: a seta avisa que a barra vem de antes. */}
                {r.cutLeft && (
                  <ChevronLeft
                    size={16}
                    aria-hidden
                    className="absolute top-1/2 left-0.5 -translate-y-1/2 text-white"
                  />
                )}
                {/* O dia do prazo no fim da barra, quando cabe à direita dela. */}
                {!r.cutRight && r.left + r.width < 88 && (
                  <span
                    aria-hidden
                    className={`absolute top-1/2 ml-1.5 -translate-y-1/2 text-xs font-bold tabular-nums ${r.state === "urgente" ? "text-warning" : "text-ink-2"}`}
                    style={{ left: `${r.left + r.width}%` }}
                  >
                    {shortDate(r.o.opening)}
                  </span>
                )}
                {/* Prazo além da janela: a barra sai pela borda e a seta avisa que continua. */}
                {r.cutRight && (
                  <ChevronRight
                    size={16}
                    aria-hidden
                    className="absolute top-1/2 right-0.5 -translate-y-1/2 text-white"
                  />
                )}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
