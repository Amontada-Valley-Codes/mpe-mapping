"use client";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { Search, SearchX, X } from "lucide-react";
import { OptionSelect } from "@/shared/components/OptionSelect";
import { Pagination, usePaged } from "@/shared/components/ListControls";
import { Lead } from "@/features/analytics/components/gestor/ui";
import { useOpportunities, useSaved } from "../hooks";
import { deadline, FAIXAS, ufName } from "../format";
import type { Opportunity } from "../types";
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
  const [fonte, setFonte] = useState("");
  const [modalidade, setModalidade] = useState("");
  const [state, setState] = useState("");
  const [city, setCity] = useState("");
  const [range, setRange] = useState("");
  const [sort, setSort] = useState("opening");
  const [tab, setTab] = useState<"abertas" | "encerradas">("abertas");
  const [onlyCompatible, setOnlyCompatible] = useState(params.get("compativeis") === "1");

  const data = query.data ?? [];
  // As licitações do PNCP não trazem área nem compatibilidade; sem dado, o filtro some.
  const hasCompat = data.some((o) => o.compatibility);
  // Um link antigo com ?compativeis=1 não pode zerar a lista quando não há compatibilidade.
  const soCompativeis = onlyCompatible && hasCompat;
  const states = distinct(data.map((o) => o.state));
  const inRange = FAIXAS.find((f) => f.value === range)?.has;
  const isOpen = (o: Opportunity) => o.status === "Aberta" && !deadline(o).closed;
  const term = search.trim();
  const closed = tab === "encerradas";
  const daAba = (o: Opportunity) => (closed ? !isOpen(o) : isOpen(o));

  // Todos os filtros, menos um (`exceto`): assim cada filtro mostra só as opções que,
  // somadas aos outros, ainda trazem resultado na aba aberta.
  type Campo = "fonte" | "modalidade" | "state" | "city" | "range" | "category";
  const passa = (o: Opportunity, exceto?: Campo) =>
    (exceto === "category" || !category || o.category === category) &&
    (exceto === "fonte" || !fonte || o.source === fonte) &&
    (exceto === "modalidade" || !modalidade || o.modality === modalidade) &&
    (exceto === "state" || !state || o.state === state) &&
    (exceto === "city" || !city || o.city === city) &&
    (exceto === "range" || !inRange || inRange(o.value)) &&
    (!soCompativeis || !!o.compatibility) &&
    (!term || matchOpportunity(o, term) !== null);

  // Os mesmos filtros valem nas duas abas; a aba só separa abertas de encerradas.
  const matching = data.filter((o) => passa(o));
  // Suspensas ficam em Abertas, com selo: ainda podem voltar a valer.
  const openList = matching.filter(isOpen);
  const closedList = matching.filter((o) => !isOpen(o));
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

  /** Quantas da aba aberta cada opção traz, com os outros filtros aplicados. */
  const contagem = (campo: Campo, valorDe: (o: Opportunity) => string) => {
    const m = new Map<string, number>();
    for (const o of data)
      if (daAba(o) && passa(o, campo)) {
        const v = valorDe(o);
        if (v) m.set(v, (m.get(v) ?? 0) + 1);
      }
    return m;
  };
  /** Opções com a contagem; a escolhida continua na lista mesmo que zere. */
  const opcoes = (
    m: Map<string, number>,
    todos: string,
    atual: string,
    rotulo: (v: string) => string = (v) => v,
  ) => [
    { value: "", label: todos },
    ...distinct([...m.keys(), atual]).map((v) => ({
      value: v,
      label: `${rotulo(v)} (${(m.get(v) ?? 0).toLocaleString("pt-BR")})`,
    })),
  ];
  const porFonte = contagem("fonte", (o) => o.source ?? "");
  const porModalidade = contagem("modalidade", (o) => o.modality);
  const porCategoria = contagem("category", (o) => o.category);
  const porCidade = contagem("city", (o) => o.city);
  const porFaixa = new Map(
    FAIXAS.map((f) => [
      f.value,
      data.filter((o) => daAba(o) && passa(o, "range") && f.has(o.value)).length,
    ]),
  );

  const changed =
    !!search || !!category || !!fonte || !!modalidade || !!state || !!city || !!range ||
    soCompativeis || sort !== "opening";
  const reset = () => {
    setSearch("");
    setCategory("");
    setFonte("");
    setModalidade("");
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
    [tab, term, category, fonte, modalidade, state, city, range, sort, soCompativeis].join("|"),
  );
  // Filtro com uma opção só não filtra nada: some (a não ser que esteja escolhido). O Estado é a exceção.
  const mostra = (m: Map<string, number>, atual: string) => m.size > 1 || !!atual;
  const onlyState = states.length === 1 ? ufName(states[0]) : null;
  const selects = [
    mostra(porFonte, fonte) && { label: "Fonte", value: fonte, onChange: setFonte, options: opcoes(porFonte, "Todas", fonte) },
    mostra(porModalidade, modalidade) && {
      label: "Modalidade",
      value: modalidade,
      onChange: setModalidade,
      options: opcoes(porModalidade, "Todas", modalidade),
    },
    mostra(porCategoria, category) && { label: "Categoria", value: category, onChange: setCategory, options: opcoes(porCategoria, "Todas", category) },
    // Com um estado só, ele fica travado à vista: a empresa precisa saber que a lista cobre só ele.
    states.length > 0 && {
      label: "Estado",
      value: onlyState ? states[0] : state,
      onChange: setState,
      disabled: !!onlyState,
      options: onlyState
        ? [{ value: states[0], label: onlyState }]
        : [{ value: "", label: "Todos" }, ...states.map((st) => ({ value: st, label: ufName(st) }))],
    },
    mostra(porCidade, city) && { label: "Cidade", value: city, onChange: setCity, options: opcoes(porCidade, "Todas", city) },
    FAIXAS.some((f) => (porFaixa.get(f.value) ?? 0) > 0 || f.value === range) && {
      label: "Valor estimado",
      value: range,
      onChange: setRange,
      options: [
        { value: "", label: "Todos" },
        ...FAIXAS.filter((f) => (porFaixa.get(f.value) ?? 0) > 0 || f.value === range).map(
          ({ value, label }) => ({ value, label: `${label} (${porFaixa.get(value) ?? 0})` }),
        ),
      ],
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
  ].filter((x) => x !== false);
  const word = closed ? "encerrada" : "aberta";
  const countText = `${filtered.length} ${filtered.length === 1 ? `licitação ${word}` : `licitações ${word}s`}${soCompativeis ? " compatíveis com sua empresa" : ""}`;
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
            ? `Licitações reunidas ${[...porFonte.keys()].map((f) => `do ${f}`).join(" e ") || "do PNCP"}. A compatibilidade é calculada a partir do CNAE e das atividades da sua empresa.`
            : "Licitações do Ceará publicadas no PNCP em que sua empresa pode disputar: todas com propostas abertas e as encerradas mais recentes, que ajudam a ver o que cada órgão já comprou."}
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
            aria-pressed={soCompativeis}
            onClick={() => setOnlyCompatible((v) => !v)}
            className={`inline-flex min-h-11 items-center gap-2.5 rounded-full border px-4 py-2 text-left text-[15px] font-semibold ${soCompativeis ? "border-success bg-success-tint text-success" : "border-line-mid bg-white text-ink-2 hover:border-ink"}`}
          >
            <span
              aria-hidden
              className={`grid size-5 shrink-0 place-items-center rounded-[5px] border-2 ${soCompativeis ? "border-success bg-success text-white" : "border-[#9aa9b8]"}`}
            >
              {soCompativeis && "✓"}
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
                  : "Tente outra palavra, outra modalidade, outra cidade ou outra faixa de valor."}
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
