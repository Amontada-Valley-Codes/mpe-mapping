"use client";
import { env } from "@/shared/config/env";
import { UnavailableFeature } from "@/shared/components/UnavailableFeature";
import { useState } from "react";
import { Search, SlidersHorizontal, ArrowLeft, ArrowRight } from "lucide-react";
import { PageHeader } from "@/shared/layouts/PageHeader";
import { Input } from "@/shared/ui/input";
import { Button } from "@/shared/ui/button";
import { Feedback, PageSkeleton } from "@/shared/components/Feedback";
import { useOpportunities, useSaved } from "../hooks";
import { OpportunityRow } from "./OpportunityRow";
function DemoOpportunities({ followed = false }: { followed?: boolean }) {
  const query = useOpportunities();
  const { saved } = useSaved();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [state, setState] = useState("");
  const [status, setStatus] = useState("");
  const [sort, setSort] = useState("opening");
  const [page, setPage] = useState(1);
  const reset = () => {
    setSearch("");
    setCategory("");
    setState("");
    setStatus("");
    setPage(1);
  };
  if (query.isPending) return <PageSkeleton />;
  if (query.isError)
    return (
      <Feedback
        error
        title="Não foi possível carregar as oportunidades"
        description="Verifique sua conexão e tente novamente."
        retry={() => void query.refetch()}
      />
    );
  const data = query.data;
  const normalize = (s: string) =>
    s
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  const filtered = data
    .filter(
      (o) =>
        (!followed || saved.includes(o.id)) &&
        (!category || o.category === category) &&
        (!state || o.state === state) &&
        (!status ||
          (status === "compatibility"
            ? !!o.compatibility
            : o.status === status)) &&
        normalize([o.title, o.agency, o.city, o.number].join(" ")).includes(
          normalize(search),
        ),
    )
    .sort((a, b) =>
      sort === "value"
        ? b.value - a.value
        : sort === "new"
          ? b.published.localeCompare(a.published)
          : a.opening.localeCompare(b.opening),
    );
  const pages = Math.max(1, Math.ceil(filtered.length / 5));
  const current = Math.min(page, pages);
  return (
    <>
      <PageHeader
        title={followed ? "No seu horizonte" : "Explore oportunidades"}
        description={
          followed
            ? "Um lugar para acompanhar os processos que merecem sua atenção."
            : "Encontre o próximo caminho para sua empresa. Refine a busca e veja o que combina com você."
        }
      />
      <div className="opportunity-workspace">
        <aside className="filter-rail">
          <div className="mb-7 flex items-center justify-between text-xs font-semibold">
            <span className="flex items-center gap-2">
              <SlidersHorizontal size={14} />
              REFINAR EXPLORAÇÃO
            </span>
            <button
              onClick={reset}
              className="text-[11px] font-normal text-blue-600"
            >
              Limpar
            </button>
          </div>
          <div className="space-y-6">
            <label className="field">
              Categoria
              <select
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">Todas as categorias</option>
                {[...new Set(data.map((o) => o.category))].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label className="field">
              Estado
              <select
                value={state}
                onChange={(e) => {
                  setState(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">Todos os estados</option>
                {[...new Set(data.map((o) => o.state))].sort().map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <label className="field">
              Situação
              <select
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">Todas as situações</option>
                <option>Aberta</option>
                <option>Em análise</option>
                <option>Encerrada</option>
                <option value="compatibility">
                  Compatíveis com meu perfil
                </option>
              </select>
            </label>
            <div className="border-t pt-5 text-xs leading-6 text-slate-400">
              A compatibilidade considera os dados fornecidos pela análise do
              perfil empresarial.
            </div>
          </div>
        </aside>
        <div className="min-w-0">
          <div className="relative mb-5">
            <Search
              size={17}
              className="absolute top-3 left-3 text-slate-400"
            />
            <Input
              className="h-11 bg-white pl-10"
              aria-label="Buscar oportunidades"
              placeholder="Busque por objeto, órgão, município ou número..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-500">
              <strong className="text-slate-800">{filtered.length}</strong>{" "}
              oportunidades encontradas
            </p>
            <label className="flex items-center gap-2 text-xs text-slate-500">
              Ordenar por
              <select
                className="rounded border bg-white px-2 py-2 text-xs"
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value);
                  setPage(1);
                }}
              >
                <option value="opening">Abertura mais próxima</option>
                <option value="new">Mais recentes</option>
                <option value="value">Maior valor</option>
              </select>
            </label>
          </div>
          {filtered.length ? (
            <div className="panel overflow-hidden">
              {filtered.slice((current - 1) * 5, current * 5).map((o) => (
                <OpportunityRow key={o.id} opportunity={o} />
              ))}
            </div>
          ) : (
            <Feedback
              title={
                followed
                  ? "Nenhuma oportunidade acompanhada neste filtro"
                  : "Nenhuma oportunidade encontrada"
              }
              description={
                followed
                  ? "Use o marcador nas oportunidades para reunir aqui os processos de seu interesse."
                  : "Tente outra palavra ou ajuste os filtros para ampliar sua busca."
              }
              retry={reset}
            />
          )}
          <div className="mt-5 flex items-center justify-between text-xs text-slate-500">
            <span>
              Página {current} de {pages}
            </span>
            <div className="flex gap-2">
              <Button
                variant="outline"
                disabled={current === 1}
                onClick={() => setPage(current - 1)}
              >
                <ArrowLeft size={14} />
                Anterior
              </Button>
              <Button
                variant="outline"
                disabled={current === pages}
                onClick={() => setPage(current + 1)}
              >
                Próxima
                <ArrowRight size={14} />
              </Button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
export function Opportunities(
  props: React.ComponentProps<typeof DemoOpportunities>,
) {
  if (!env.USE_MOCK_AUTH)
    return <UnavailableFeature title="Encontre seu próximo caminho." />;
  return <DemoOpportunities {...props} />;
}
