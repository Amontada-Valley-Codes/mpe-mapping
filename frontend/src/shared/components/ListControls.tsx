"use client";
import { useState } from "react";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";

/** Texto sem acento e em minúsculas, para a busca achar "sao" em "São". */
export const semAcento = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

/** Todas as palavras da busca aparecem no texto, em qualquer ordem ("sobral saude"). */
export const combina = (texto: string, busca: string) => {
  const t = semAcento(texto);
  return semAcento(busca)
    .split(/\s+/)
    .every((p) => t.includes(p));
};

/** Caixa de busca do modelo v2 (a mesma da lista de empresas do admin). */
export function SearchField({
  id,
  label = "Buscar",
  value,
  onChange,
  placeholder,
}: {
  id: string;
  label?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <div role="search" className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[15px] font-semibold">
        {label}
      </label>
      <div className="flex min-h-12 items-center gap-2 rounded-lg border border-line-mid bg-white px-3 focus-within:border-primary focus-within:ring-[3px] focus-within:ring-primary/20">
        <Search size={18} aria-hidden className="text-ink-3" />
        <input
          id={id}
          type="search"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="min-w-0 flex-1 bg-transparent text-base outline-none"
        />
      </div>
    </div>
  );
}

/**
 * Fatia a lista em páginas. Quando `key` muda (busca ou filtro novos), volta
 * para a primeira página, sem efeito colateral.
 */
export function usePaged<T>(items: T[], size: number, key: string) {
  const [state, setState] = useState({ key, page: 1 });
  const pages = Math.max(1, Math.ceil(items.length / size));
  const page = state.key === key ? Math.min(state.page, pages) : 1;
  const start = (page - 1) * size;
  return {
    page,
    pages,
    total: items.length,
    start,
    items: items.slice(start, start + size),
    setPage: (p: number) => setState({ key, page: p }),
  };
}

const botao =
  "inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-input bg-white px-3.5 text-[15px] font-semibold text-ink hover:border-ink hover:bg-canvas disabled:pointer-events-none disabled:opacity-40";

/** "Anterior · Página 2 de 8 · Próxima", com quantos itens aparecem. */
export function Pagination({
  paged,
  label,
  noun = label,
}: {
  paged: ReturnType<typeof usePaged<unknown>>;
  /** Nome da lista no plural (ex.: "empresas"), também para leitores de tela. */
  label: string;
  /** Como contar os itens, se for diferente do nome da lista. */
  noun?: string;
}) {
  const { page, pages, total, start, items, setPage } = paged;
  // Numa página só, a contagem já aparece acima da lista.
  if (pages <= 1) return null;
  return (
    <nav
      aria-label={`Páginas da lista de ${label}`}
      className="no-print flex flex-wrap items-center justify-between gap-3 border-t border-line-soft pt-4"
    >
      <p aria-live="polite" className="text-[15px] text-ink-3 tabular-nums">
        Mostrando {start + 1}–{start + items.length} de{" "}
        {total.toLocaleString("pt-BR")} {noun}
      </p>
      <div className="flex items-center gap-2">
        <button
          type="button"
          className={botao}
          disabled={page === 1}
          onClick={() => setPage(page - 1)}
        >
          <ChevronLeft size={18} aria-hidden />
          Anterior
        </button>
        <span className="px-1 text-[15px] font-semibold tabular-nums">
          Página {page} de {pages}
        </span>
        <button
          type="button"
          className={botao}
          disabled={page === pages}
          onClick={() => setPage(page + 1)}
        >
          Próxima
          <ChevronRight size={18} aria-hidden />
        </button>
      </div>
    </nav>
  );
}
