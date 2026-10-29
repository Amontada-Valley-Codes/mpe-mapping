"use client";
import { createContext, useContext, useState, type ReactNode } from "react";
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
export function GestorFiltersProvider({
  children,
  municipioPrincipal,
}: {
  children: ReactNode;
  /** Município do cadastro: o painel do Gestor abre nele. */
  municipioPrincipal?: string;
}) {
  const [selection, setSelection] = useState<GestorSelection>(initialSelection);
  const [filters, setFilters] = useState<PublicFilters>({
    municipality: municipioPrincipal ?? "",
    startYear: 2025,
    endYear: 2025,
  });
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
