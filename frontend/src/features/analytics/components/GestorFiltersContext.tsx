"use client";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  initialSelection,
  type GestorSelection,
} from "../comparison-contracts";
import type { PublicFilters } from "../public-contracts";
const Context = createContext<{
  selection: GestorSelection;
  setSelection: (selection: GestorSelection) => void;
  filters: PublicFilters;
  setFilters: (filters: PublicFilters) => void;
} | null>(null);

/** Último ano completo: o padrão quando o link não traz o período. */
export function lastFullYear(now = new Date()) {
  return now.getFullYear() - 1;
}

/**
 * Filtros a partir do endereço (?municipio=037&de=2025&ate=2026). Valores
 * inválidos são ignorados e caem no padrão.
 */
export function filtersFromParams(
  params: Pick<URLSearchParams, "get">,
  fallbackMunicipality = "",
  now = new Date(),
): PublicFilters {
  const year = (v: string | null) => {
    const n = Number(v);
    return v && Number.isInteger(n) && n >= 2000 && n <= 2100 ? n : undefined;
  };
  const code = params.get("municipio");
  const municipality =
    code === null
      ? fallbackMunicipality
      : code === "" || /^[\w-]{1,20}$/.test(code)
        ? code
        : fallbackMunicipality;
  let startYear = year(params.get("de"));
  let endYear = year(params.get("ate"));
  if (startYear === undefined && endYear === undefined)
    startYear = endYear = lastFullYear(now);
  startYear ??= endYear;
  endYear ??= startYear;
  if (startYear! > endYear!) [startYear, endYear] = [endYear, startYear];
  return { municipality, startYear, endYear };
}

/** O contrário: os filtros como parâmetros do endereço. */
export function filtersToParams(filters: PublicFilters) {
  const params = new URLSearchParams();
  // "municipio=" vazio = todos os municípios (diferente de não informar).
  params.set("municipio", filters.municipality);
  if (filters.startYear !== undefined) params.set("de", String(filters.startYear));
  if (filters.endYear !== undefined) params.set("ate", String(filters.endYear));
  return params;
}

export function GestorFiltersProvider({
  children,
  municipioPrincipal,
}: {
  children: ReactNode;
  /** Município do cadastro: o painel do Gestor abre nele. */
  municipioPrincipal?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [selection, setSelection] = useState<GestorSelection>(initialSelection);
  // O recorte vem do endereço: recarregar a página ou mandar o link mantém
  // município e período.
  const [filters, setFilters] = useState<PublicFilters>(() =>
    filtersFromParams(params, municipioPrincipal ?? ""),
  );

  // Cada mudança (e cada troca de página pelo menu) grava o recorte no
  // endereço, sem criar uma entrada nova no histórico.
  useEffect(() => {
    const next = filtersToParams(filters);
    const current = new URLSearchParams(params.toString());
    const same = ["municipio", "de", "ate"].every(
      (k) => current.get(k) === next.get(k),
    );
    if (same) return;
    for (const [k, v] of next) current.set(k, v);
    router.replace(`${pathname}?${current.toString()}`, { scroll: false });
  }, [filters, pathname, params, router]);

  return (
    <Context.Provider value={{ filters, setFilters, selection, setSelection }}>
      {children}
    </Context.Provider>
  );
}
export function useGestorFilters() {
  const context = useContext(Context);
  if (!context) throw new Error("Filtros do Gestor fora do contexto.");
  return context;
}
