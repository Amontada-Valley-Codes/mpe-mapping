"use client";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { Search, SearchX, X } from "lucide-react";
import { OptionSelect } from "@/shared/components/OptionSelect";
import { Pagination, usePaged } from "@/shared/components/ListControls";
import { Lead } from "@/features/analytics/components/gestor/ui";
import { useOpportunities, useSaved } from "../hooks";
import { deadline, FAIXAS, ufName } from "../format";
import { OpportunityCard } from "./OpportunityCard";
import { Followed } from "./Followed";
import { matchOpportunity } from "../search";


/** Valores únicos, sem vazio, em ordem alfabética do português. */
const distinct = (values: string[]) =>
  [...new Set(values)].filter(Boolean).sort((a, b) => a.localeCompare(b, "pt-BR"));

function DemoOpportunities() {
  const params = useSearchParams();
  const query = useOpportunities();
  const { saved, toggle, pending } = useSaved();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [state, setState] = useState("");
  const [city, setCity] = useState("");
  const [range, setRange] = useState("");
  const [sort, setSort] = useState("opening");
  const [tab, setTab] = useState<"abertas" | "encerradas">("abertas");
  const [onlyCompatible, setOnlyCompatible] = useState(params.get("compativeis") === "1");

  const data = query.data ?? [];
  const categories = [...new Set(data.map((o) => o.category))]
    .filter(Boolean)
    .sort();
  // As licitações do PNCP não trazem área nem compatibilidade; sem dado, o filtro some.
  const hasCompat = data.some((o) => o.compatibility);
  const states = distinct(data.map((o) => o.state));
  const cities = distinct(data.map((o) => o.city));
  const ranges = FAIXAS.filter((f) => data.some((o) => f.has(o.value)));
  const inRange = FAIXAS.find((f) => f.value === range)?.has;
  const isOpen = (o: (typeof data)[number]) => o.status === "Aberta" && !deadline(o).closed;
  const term = search.trim();

  // Os mesmos filtros valem nas duas abas; a aba só separa abertas de encerradas.
  const matching = data.filter(
    (o) =>
      (!category || o.category === category) &&
      (!state || o.state === state) &&
      (!city || o.city === city) &&
      (!inRange || inRange(o.value)) &&
      (!onlyCompatible || !!o.compatibility) &&
      (!term || matchOpportunity(o, term) !== null),
  );
  // Suspensas ficam em Abertas, com selo: ainda podem voltar a valer.
  const openList = matching.filter(isOpen);
  const closedList = matching.filter((o) => !isOpen(o));
  const closed = tab === "encerradas";
  const filtered = (closed ? closedList : openList).sort((a, b) =>
    sort === "value"
      ? b.value - a.value
      : sort === "recent"
        ? b.published.localeCompare(a.published)
        : // Abertas: o prazo que vence primeiro. Encerradas: a que fechou por último.
          closed
          ? b.opening.localeCompare(a.opening)
          : a.opening.localeCompare(b.opening),
  );

  const changed =
    !!search || !!category || !!state || !!city || !!range ||
    onlyCompatible || sort !== "opening";
  const reset = () => {
    setSearch("");
    setCategory("");
    setState("");
    setCity("");
    setRange("");
    setSort("opening");
    setOnlyCompatible(false);
  };
  // Qualquer filtro novo volta para a primeira página.
  const paged = usePaged(
    filtered,
    10,
    [tab, term, category, state, city, range, sort, onlyCompatible].join("|"),
  );
  const all = (label: string, values: string[]) => [
    { value: "", label },
    ...values.map((v) => ({ value: v, label: v })),
  ];
  // Filtro com uma opção só não filtra nada: some. O Estado é a exceção (veja abaixo).
  const onlyState = states.length === 1 ? ufName(states[0]) : null;
  const selects = [
    categories.length > 1 && { label: "Categoria", value: category, onChange: setCategory, options: all("Todas", categories) },
    // Com um estado só, ele fica travado à vista: a empresa precisa saber que a lista cobre só ele.
    states.length > 0 && {
      label: "Estado",
      value: onlyState ? states[0] : state,
      onChange: setState,
      disabled: !!onlyState,
      options: onlyState
        ? [{ value: states[0], label: onlyState }]
        : [{ value: "", label: "Todos" }, ...states.map((s) => ({ value: s, label: ufName(s) }))],
    },
    cities.length > 1 && { label: "Cidade", value: city, onChange: setCity, options: all("Todas", cities) },
    ranges.length > 0 && {
      label: "Valor estimado",
      value: range,
      onChange: setRange,
      options: [{ value: "", label: "Todos" }, ...ranges.map(({ value, label }) => ({ value, label }))],
    },
    {
      label: "Ordenar por",
      value: sort,
      onChange: setSort,
      options: [
        { value: "opening", label: closed ? "Fechadas há pouco" : "Prazo mais próximo" },
        { value: "value", label: "Maior valor" },
        { value: "recent", label: "Publicadas por último" },
      ],
    },
  ].filter((s) => s !== false);
  const word = closed ? "encerrada" : "aberta";
  const countText = `${filtered.length} ${filtered.length === 1 ? `licitação ${word}` : `licitações ${word}s`}${onlyCompatible ? " compatíveis com sua empresa" : ""}`;
  const tabs = [
    { key: "abertas", label: "Abertas", count: openList.length },
    { key: "encerradas", label: "Encerradas", count: closedList.length },
  ] as const;

  return (
    <div className="grid gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-[28px] leading-tight font-extrabold tracking-[-0.02em] md:text-[30px]">
          Oportunidades
        </h1>
        <Lead>
          {hasCompat
            ? "Licitações reunidas do PNCP e do TCE-CE. A compatibilidade é calculada a partir do CNAE e das atividades da sua empresa."
            : "Licitações do Ceará publicadas no PNCP nos últimos 90 dias. As encerradas ajudam a ver o que cada órgão já comprou."}
        </Lead>
      </header>

      <div role="group" aria-label="Quais licitações mostrar" className="flex gap-1 border-b border-line">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            aria-pressed={tab === t.key}
            onClick={() => setTab(t.key)}
            className={`-mb-px inline-flex min-h-11 items-center gap-2 border-b-[3px] px-4 text-[15px] font-semibold ${tab === t.key ? "border-primary text-ink" : "border-transparent text-muted-foreground hover:text-ink"}`}
          >
            {t.label}
            {!query.isPending && (
              <span
                className={`rounded-full px-2 py-0.5 text-sm tabular-nums ${tab === t.key ? "bg-[#e8f1ff] text-info" : "bg-[#eef2f6] text-ink-3"}`}
              >
                {t.count.toLocaleString("pt-BR")}
              </span>
            )}
          </button>
        ))}
      </div>

      <section aria-label="Filtros" className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-4 md:p-5">
        {/* A partir de 1536px, busca e filtros numa linha só; antes, a busca em cima e os filtros em grade. */}
        <div className="grid grid-cols-[repeat(auto-fit,minmax(170px,1fr))] gap-3 2xl:flex 2xl:items-end">
          <div className="relative col-span-full 2xl:min-w-0 2xl:flex-[1.5]">
            <label htmlFor="busca" className="mb-1.5 block text-sm font-semibold text-ink">
              Buscar
            </label>
            <Search size={18} aria-hidden className="pointer-events-none absolute bottom-[13px] left-3.5 text-muted-foreground" />
            <input
              id="busca"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Objeto, item, órgão ou cidade"
              className="h-11 w-full rounded-lg border border-input bg-white pr-3 pl-11 text-base text-ink outline-none focus:border-primary focus:ring-[3px] focus:ring-primary/20"
            />
          </div>
          {selects.map((s) => (
            <div key={s.label} className="2xl:min-w-0 2xl:flex-1">
              <OptionSelect {...s} />
            </div>
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 empty:hidden">
          {onlyState && (
            <p className="text-sm text-muted-foreground">
              Por enquanto, só há licitações de um estado: {onlyState}.
            </p>
          )}
          {hasCompat && (
          <button
            type="button"
            aria-pressed={onlyCompatible}
            onClick={() => setOnlyCompatible((v) => !v)}
            className={`inline-flex min-h-11 items-center gap-2.5 rounded-full border px-4 py-2 text-left text-[15px] font-semibold ${onlyCompatible ? "border-success bg-success-tint text-success" : "border-line-mid bg-white text-ink-2 hover:border-ink"}`}
          >
            <span
              aria-hidden
              className={`grid size-5 shrink-0 place-items-center rounded-[5px] border-2 ${onlyCompatible ? "border-success bg-success text-white" : "border-[#9aa9b8]"}`}
            >
              {onlyCompatible && "✓"}
            </span>
            Só compatíveis com minha empresa
          </button>
          )}
          {changed && (
            <button
              type="button"
              onClick={reset}
              className="inline-flex min-h-11 items-center gap-1.5 text-[15px] font-semibold text-ink underline underline-offset-4"
            >
              <X size={16} aria-hidden />
              Limpar filtros
            </button>
          )}
        </div>
      </section>

      {query.isPending ? (
        <div className="grid gap-3" role="status" aria-label="Carregando oportunidades">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-36 animate-pulse rounded-2xl bg-white" />
          ))}
        </div>
      ) : query.isError ? (
        <div role="alert" className="rounded-2xl border border-line bg-white p-6 text-[15px]">
          <p className="font-semibold">Não foi possível carregar as oportunidades.</p>
          <p className="mt-1 text-muted-foreground">Verifique sua conexão e tente novamente.</p>
          <button type="button" className="ds-btn ds-btn-outline mt-4" onClick={() => void query.refetch()}>
            Tentar novamente
          </button>
        </div>
      ) : (
        <section aria-label="Resultados" className="flex flex-col gap-3">
          {/* O número já aparece na aba; aqui fica só para leitor de tela ouvir quando muda. */}
          <p aria-live="polite" className="sr-only">
            {countText}
          </p>
          {filtered.length === 0 ? (
            <div role="status" className="flex flex-col items-start gap-3 rounded-2xl border border-line bg-white p-6">
              <SearchX size={28} aria-hidden className="text-muted-foreground" />
              <p className="text-lg font-bold">Nenhuma oportunidade encontrada</p>
              <p className="text-[15px] text-muted-foreground">
                {hasCompat
                  ? "Tente outra palavra, outro estado ou desligue o filtro de compatíveis."
                  : "Tente outra palavra, outra cidade ou outra faixa de valor."}
              </p>
              <button type="button" className="ds-btn ds-btn-outline" onClick={reset}>
                Limpar filtros
              </button>
            </div>
          ) : (
            <>
              {paged.items.map((o) => (
                <OpportunityCard
                  key={o.id}
                  o={o}
                  saved={saved.includes(o.id)}
                  onToggle={() => toggle(o.id)}
                  pending={pending}
                  term={term}
                />
              ))}
              <Pagination paged={paged} label="oportunidades" />
            </>
          )}
        </section>
      )}
    </div>
  );
}

export function Opportunities({ followed = false }: { followed?: boolean }) {
  return followed ? <Followed /> : <DemoOpportunities />;
}
