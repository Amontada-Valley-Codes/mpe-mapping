"use client";
import { useState } from "react";
import { Button } from "@/shared/ui/button";
import { Search, RotateCcw, X } from "lucide-react";
import { publicFiltersSchema, type PublicFilters } from "../public-contracts";
import {
  comparisonInputSchema,
  initialSelection,
  type GestorSelection,
} from "../comparison-contracts";
export function PremiumFilters({
  initialFilters,
  initialMode = initialSelection,
  allowComparison = false,
  municipalities,
  loading,
  error,
  onRetry,
  onApply,
}: {
  initialFilters?: PublicFilters;
  initialMode?: GestorSelection;
  allowComparison?: boolean;
  municipalities: { codigo_municipio: string; nome_municipio: string }[];
  loading: boolean;
  error?: string;
  onRetry: () => void;
  onApply: (filters: PublicFilters, selection: GestorSelection) => void;
}) {
  const [mode, setMode] = useState<GestorSelection["mode"]>(
    allowComparison ? initialMode.mode : "individual",
  );
  const [selected, setSelected] = useState(initialMode.municipalities);
  const [municipality, setMunicipality] = useState(
    initialFilters?.municipality ?? "",
  );
  const [start, setStart] = useState(
    initialFilters ? String(initialFilters.startYear ?? "") : "2025",
  );
  const [end, setEnd] = useState(
    initialFilters ? String(initialFilters.endYear ?? "") : "2025",
  );
  const [validation, setValidation] = useState("");
  const names = new Map(
    municipalities.map((m) => [m.codigo_municipio, m.nome_municipio]),
  );
  return (
    <form
      className="panel p-4"
      aria-label="Filtros do Gestor Público"
      onSubmit={(event) => {
        event.preventDefault();
        const parsed = publicFiltersSchema.safeParse({
          municipality:
            mode === "comparison" ? (selected[0] ?? "") : municipality,
          startYear: start ? Number(start) : undefined,
          endYear: end ? Number(end) : undefined,
        });
        if (!parsed.success) {
          setValidation(parsed.error.issues[0].message);
          return;
        }
        if (mode === "comparison") {
          const comparison = comparisonInputSchema.safeParse({
            municipalities: selected,
            period: parsed.data,
          });
          if (!comparison.success) {
            setValidation(comparison.error.issues[0].message);
            return;
          }
        }
        setValidation("");
        onApply(parsed.data, { mode, municipalities: selected });
      }}
    >
      {allowComparison && (
        <fieldset className="mb-3 flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-slate-100 pb-3">
          <legend className="sr-only">Modo de análise</legend>
          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium">
            <input
              type="radio"
              name="analysis-mode"
              checked={mode === "individual"}
              onChange={() => setMode("individual")}
              className="accent-blue-600"
            />
            Análise individual
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium">
            <input
              type="radio"
              name="analysis-mode"
              checked={mode === "comparison"}
              onChange={() => {
                setMode("comparison");
                if (!selected.length && municipality)
                  setSelected([municipality]);
              }}
              className="accent-blue-600"
            />
            Comparação entre municípios
          </label>
          {mode === "comparison" && (
            <span className="text-xs text-slate-500">2 a 4 municípios</span>
          )}
        </fieldset>
      )}
      <div className="grid items-end gap-3 lg:grid-cols-[minmax(180px,1.7fr)_minmax(100px,1fr)_minmax(100px,1fr)] xl:grid-cols-[minmax(220px,1.7fr)_minmax(100px,1fr)_minmax(100px,1fr)_auto]">
        {mode === "individual" ? (
          <label className="field">
            Município
            <select
              disabled={loading}
              value={municipality}
              onChange={(e) => setMunicipality(e.target.value)}
            >
              <option value="">Todos os municípios (visão consolidada)</option>
              {municipalities.map((m) => (
                <option key={m.codigo_municipio} value={m.codigo_municipio}>
                  {m.nome_municipio}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <label className="field">
            Municípios para comparar
            <select
              aria-label="Adicionar município à comparação"
              disabled={loading || selected.length >= 4}
              value=""
              onChange={(e) => {
                if (
                  e.target.value &&
                  selected.length < 4 &&
                  !selected.includes(e.target.value)
                )
                  setSelected([...selected, e.target.value]);
              }}
            >
              <option value="">
                {selected.length >= 4
                  ? "Limite de 4 municípios"
                  : "Adicionar município"}
              </option>
              {municipalities.map((m) => (
                <option
                  key={m.codigo_municipio}
                  value={m.codigo_municipio}
                  disabled={selected.includes(m.codigo_municipio)}
                >
                  {m.nome_municipio}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="field">
          Ano inicial
          <input
            type="number"
            min={1990}
            max={2100}
            value={start}
            onChange={(e) => setStart(e.target.value)}
          />
        </label>
        <label className="field">
          Ano final
          <input
            type="number"
            min={1990}
            max={2100}
            value={end}
            onChange={(e) => setEnd(e.target.value)}
          />
        </label>
        <div className="flex gap-2">
          <Button type="submit">
            <Search size={14} />
            Aplicar filtros
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setMunicipality("");
              setStart("");
              setEnd("");
              setSelected([]);
              setMode("individual");
              setValidation("");
              onApply({ municipality: "" }, initialSelection);
            }}
          >
            <RotateCcw size={14} />
            Limpar
          </Button>
        </div>
      </div>
      {mode === "comparison" && (
        <div
          className="mt-3 flex flex-wrap gap-2"
          aria-label="Municípios selecionados"
        >
          {selected.length === 0 && (
            <p className="text-xs text-slate-500">
              Adicione pelo menos dois municípios para comparar.
            </p>
          )}
          {selected.map((code) => (
            <span
              key={code}
              className="inline-flex items-center gap-2 border border-blue-100 bg-blue-50 px-2 py-1 text-xs text-blue-800"
            >
              {names.get(code) ?? code}
              <button
                type="button"
                aria-label={"Remover " + (names.get(code) ?? code)}
                onClick={() => setSelected(selected.filter((c) => c !== code))}
              >
                <X size={13} />
              </button>
            </span>
          ))}
        </div>
      )}
      <p className="mt-2 text-[11px] text-slate-500">
        {!allowComparison ? "Consulta individual nesta seção. " : ""}Anos vazios
        consultam todo o período disponível.
      </p>
      {validation && (
        <p role="alert" className="field-error mt-2">
          {validation}
        </p>
      )}
      {error && (
        <p role="alert" className="field-error mt-2">
          {error}{" "}
          <button className="underline" type="button" onClick={onRetry}>
            Tentar novamente
          </button>
        </p>
      )}
    </form>
  );
}
