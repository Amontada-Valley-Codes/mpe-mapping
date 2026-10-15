"use client";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { Search, SearchX, X } from "lucide-react";
import { env } from "@/shared/config/env";
import { UnavailableFeature } from "@/shared/components/UnavailableFeature";
import { OptionSelect } from "@/shared/components/OptionSelect";
import { Lead } from "@/features/analytics/components/gestor/ui";
import { useOpportunities, useSaved } from "../hooks";
import { deadline } from "../format";
import { OpportunityCard } from "./OpportunityCard";
import { Followed } from "./Followed";

const PAGE = 10;

const normalize = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

function DemoOpportunities() {
  const params = useSearchParams();
  const query = useOpportunities();
  const { saved, toggle, pending } = useSaved();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [state, setState] = useState("");
  const [status, setStatus] = useState("Aberta");
  const [sort, setSort] = useState("opening");
  const [onlyCompatible, setOnlyCompatible] = useState(params.get("compativeis") === "1");
  const [shown, setShown] = useState(PAGE);

  const data = query.data ?? [];
  const categories = [...new Set(data.map((o) => o.category))].sort();
  const states = [...new Set(data.map((o) => o.state))].sort();
  const isOpen = (o: (typeof data)[number]) => o.status === "Aberta" && deadline(o).days >= 0;
  const term = normalize(search.trim());

  const filtered = data
    .filter(
      (o) =>
        (!category || o.category === category) &&
        (!state || o.state === state) &&
        (status === "" ||
          (status === "Aberta" ? isOpen(o) : status === "Encerrada" ? !isOpen(o) && o.status !== "Em análise" : o.status === status)) &&
        (!onlyCompatible || !!o.compatibility) &&
        (!term || normalize([o.title, o.agency, o.city, o.state, o.number].join(" ")).includes(term)),
    )
    .sort((a, b) =>
      sort === "value"
        ? b.value - a.value
        : sort === "recent"
          ? b.published.localeCompare(a.published)
          : a.opening.localeCompare(b.opening),
    );

  const changed =
    !!search || !!category || !!state || status !== "Aberta" || onlyCompatible || sort !== "opening";
  const reset = () => {
    setSearch("");
    setCategory("");
    setState("");
    setStatus("Aberta");
    setSort("opening");
    setOnlyCompatible(false);
    setShown(PAGE);
  };
  const statusWord =
    status === "Aberta" ? "aberta" : status === "Encerrada" ? "encerrada" : status === "Em análise" ? "em análise" : "";
  const countText = `${filtered.length} ${filtered.length === 1 ? "oportunidade" : "oportunidades"}${statusWord ? " " + (filtered.length === 1 ? statusWord : statusWord + "s") : ""}${onlyCompatible ? " compatíveis com sua empresa" : ""}`;

  return (
    <div className="grid gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-[28px] leading-tight font-extrabold tracking-[-0.02em] md:text-[30px]">
          Oportunidades
        </h1>
        <Lead>
          Licitações reunidas do PNCP e do TCE-CE. A compatibilidade é calculada a
          partir do CNAE e das atividades da sua empresa.
        </Lead>
      </header>

      <section aria-label="Filtros" className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-4 md:p-5">
        <div className="relative">
          <label htmlFor="busca" className="mb-1.5 block text-sm font-semibold text-ink">
            Buscar
          </label>
          <Search size={18} aria-hidden className="pointer-events-none absolute bottom-3.5 left-3.5 text-muted-foreground" />
          <input
            id="busca"
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setShown(PAGE);
            }}
            placeholder="Objeto, órgão ou cidade"
            className="h-12 w-full rounded-[10px] border border-[#a9b8c6] bg-white pr-3 pl-11 text-base text-ink outline-none focus:border-primary focus:ring-[3px] focus:ring-primary/20"
          />
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <OptionSelect
            label="Categoria"
            value={category}
            onChange={setCategory}
            options={[{ value: "", label: "Todas" }, ...categories.map((c) => ({ value: c, label: c }))]}
          />
          <OptionSelect
            label="Estado"
            value={state}
            onChange={setState}
            options={[{ value: "", label: "Todos" }, ...states.map((s) => ({ value: s, label: s }))]}
          />
          <OptionSelect
            label="Situação"
            value={status}
            onChange={setStatus}
            options={[
              { value: "Aberta", label: "Abertas" },
              { value: "Em análise", label: "Em análise" },
              { value: "Encerrada", label: "Encerradas" },
              { value: "", label: "Todas" },
            ]}
          />
          <OptionSelect
            label="Ordenar por"
            value={sort}
            onChange={setSort}
            options={[
              { value: "opening", label: "Abertura mais próxima" },
              { value: "value", label: "Maior valor" },
              { value: "recent", label: "Mais recentes" },
            ]}
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            aria-pressed={onlyCompatible}
            onClick={() => {
              setOnlyCompatible((v) => !v);
              setShown(PAGE);
            }}
            className={`inline-flex min-h-11 items-center gap-2.5 rounded-full border px-4 text-[15px] font-semibold ${onlyCompatible ? "border-[#17603f] bg-[#e7f5ee] text-[#17603f]" : "border-[#c9d5e0] bg-white text-[#22394a] hover:border-ink"}`}
          >
            <span
              aria-hidden
              className={`grid size-5 place-items-center rounded-[5px] border-2 ${onlyCompatible ? "border-[#17603f] bg-[#17603f] text-white" : "border-[#9aa9b8]"}`}
            >
              {onlyCompatible && "✓"}
            </span>
            Só compatíveis com minha empresa
          </button>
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
          <p aria-live="polite" className="text-[17px] font-bold">
            {countText}
          </p>
          {filtered.length === 0 ? (
            <div role="status" className="flex flex-col items-start gap-3 rounded-2xl border border-line bg-white p-6">
              <SearchX size={28} aria-hidden className="text-muted-foreground" />
              <p className="text-lg font-bold">Nenhuma oportunidade encontrada</p>
              <p className="text-[15px] text-muted-foreground">
                Tente outra palavra, outro estado ou desligue o filtro de compatíveis.
              </p>
              <button type="button" className="ds-btn ds-btn-outline" onClick={reset}>
                Limpar filtros
              </button>
            </div>
          ) : (
            <>
              {filtered.slice(0, shown).map((o) => (
                <OpportunityCard
                  key={o.id}
                  o={o}
                  saved={saved.includes(o.id)}
                  onToggle={() => toggle(o.id)}
                  pending={pending}
                />
              ))}
              {filtered.length > shown && (
                <button
                  type="button"
                  className="ds-btn ds-btn-outline self-center"
                  onClick={() => setShown((n) => n + PAGE)}
                >
                  Mostrar mais {Math.min(PAGE, filtered.length - shown)}
                </button>
              )}
            </>
          )}
        </section>
      )}
    </div>
  );
}

export function Opportunities({ followed = false }: { followed?: boolean }) {
  if (!env.USE_MOCK_AUTH)
    return (
      <UnavailableFeature
        title={followed ? "Acompanhadas" : "Oportunidades"}
        description="As oportunidades aparecem aqui quando o serviço de licitações estiver disponível."
      />
    );
  return followed ? <Followed /> : <DemoOpportunities />;
}
