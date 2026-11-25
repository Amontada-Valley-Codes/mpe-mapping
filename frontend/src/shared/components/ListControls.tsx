"use client";
import { useEffect, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Search,
} from "lucide-react";
import { OptionSelect } from "./OptionSelect";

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

/** Escolhas de "Linhas por página". */
export const TAMANHOS_PAGINA = [10, 20, 50];

/**
 * Fatia a lista em páginas. Quando `key` muda (busca ou filtro novos), volta
 * para a primeira página, sem efeito colateral. `size` é o tamanho inicial;
 * quem usa a lista pode trocar em "Linhas por página".
 */
export function usePaged<T>(items: T[], size: number, key: string) {
  const [state, setState] = useState({ key, page: 1, size });
  const pages = Math.max(1, Math.ceil(items.length / state.size));
  const page = state.key === key ? Math.min(state.page, pages) : 1;
  const start = (page - 1) * state.size;
  return {
    page,
    pages,
    size: state.size,
    total: items.length,
    start,
    items: items.slice(start, start + state.size),
    setPage: (p: number) => setState((s) => ({ ...s, key, page: p })),
    // Com outro tamanho, a página atual muda de sentido: volta para a primeira.
    setSize: (n: number) => setState({ key, page: 1, size: n }),
  };
}

/**
 * Página e tamanho de uma lista paginada pela rota (o servidor manda só a
 * página pedida). Quando `key` muda (busca ou filtro novos), volta para a primeira.
 */
export function usePaginaRemota(key: string, size = 20) {
  const [state, setState] = useState({ key, page: 1, size });
  return {
    page: state.key === key ? state.page : 1,
    size: state.size,
    setPage: (p: number) => setState((s) => ({ ...s, key, page: p })),
    setSize: (n: number) => setState({ key, page: 1, size: n }),
  };
}

/** O mesmo formato de usePaged, para o <Pagination>, a partir da página que veio da rota. */
export function paginaRemota<T>(
  p: ReturnType<typeof usePaginaRemota>,
  items: T[],
  total: number,
) {
  return {
    ...p,
    pages: Math.max(1, Math.ceil(total / p.size)),
    total,
    start: (p.page - 1) * p.size,
    items,
  };
}

/** O valor só muda depois de `ms` sem novidade: a busca não vira uma requisição por letra. */
export function useAtrasado<T>(valor: T, ms = 300): T {
  const [atrasado, setAtrasado] = useState(valor);
  useEffect(() => {
    const t = setTimeout(() => setAtrasado(valor), ms);
    return () => clearTimeout(t);
  }, [valor, ms]);
  return atrasado;
}

const botaoIcone =
  "inline-grid size-11 place-items-center rounded-lg border border-input bg-white text-ink hover:border-ink hover:bg-canvas disabled:pointer-events-none disabled:opacity-40";

/** "Mostrando 1–10 de 68 · Linhas por página · Página 1 de 7 · « ‹ › »". */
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
  const { page, pages, size, total, start, items, setPage, setSize } = paged;
  // Cabe tudo na menor página: não há o que paginar.
  if (total <= TAMANHOS_PAGINA[0]) return null;
  const tamanhos = [...new Set([...TAMANHOS_PAGINA, size])].sort((a, b) => a - b);
  const botoes = [
    { rotulo: "Primeira página", icone: ChevronsLeft, ir: 1, off: page === 1 },
    { rotulo: "Página anterior", icone: ChevronLeft, ir: page - 1, off: page === 1 },
    { rotulo: "Próxima página", icone: ChevronRight, ir: page + 1, off: page === pages },
    { rotulo: "Última página", icone: ChevronsRight, ir: pages, off: page === pages },
  ];
  return (
    <nav
      aria-label={`Páginas da lista de ${label}`}
      className="no-print flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-line-soft pt-4"
    >
      <p aria-live="polite" className="text-[15px] text-ink-3 tabular-nums">
        Mostrando {start + 1}–{start + items.length} de{" "}
        {total.toLocaleString("pt-BR")} {noun}
      </p>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <div className="flex items-center gap-2.5">
          <span aria-hidden className="text-[15px] font-semibold whitespace-nowrap">
            Linhas por página
          </span>
          <div className="w-[88px]">
            <OptionSelect
              label="Linhas por página"
              hideLabel
              value={String(size)}
              onChange={(v) => setSize(Number(v))}
              options={tamanhos.map((n) => ({ value: String(n), label: String(n) }))}
            />
          </div>
        </div>
        <span className="text-[15px] font-semibold whitespace-nowrap tabular-nums">
          Página {page} de {pages}
        </span>
        <div className="flex items-center gap-2">
          {botoes.map(({ rotulo, icone: Icone, ir, off }) => (
            <button
              key={rotulo}
              type="button"
              className={botaoIcone}
              disabled={off}
              onClick={() => setPage(ir)}
              aria-label={rotulo}
              title={rotulo}
            >
              <Icone size={18} aria-hidden />
            </button>
          ))}
        </div>
      </div>
    </nav>
  );
}
