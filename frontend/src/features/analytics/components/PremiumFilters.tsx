"use client";
import { MunicipalitySelect } from "./MunicipalitySelect";
import { useState } from "react";
import { X } from "lucide-react";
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
  const [searchReset, setSearchReset] = useState(0);
  const names = new Map(
    municipalities.map((m) => [m.codigo_municipio, m.nome_municipio]),
  );
  return (
    <form
      className="panel no-print p-5"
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
        <fieldset className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2">
          <legend className="sr-only">Modo de análise</legend>
          <label className="flex min-h-10 cursor-pointer items-center gap-2 rounded-full border border-[#a9b8c6] px-4 text-[15px] font-semibold has-checked:border-primary has-checked:bg-tint has-checked:text-[#084aa8]">
            <input
              type="radio"
              name="analysis-mode"
              checked={mode === "individual"}
              onChange={() => setMode("individual")}
              className="size-4 accent-[#0b5fd6]"
            />
            Análise individual
          </label>
          <label className="flex min-h-10 cursor-pointer items-center gap-2 rounded-full border border-[#a9b8c6] px-4 text-[15px] font-semibold has-checked:border-primary has-checked:bg-tint has-checked:text-[#084aa8]">
            <input
              type="radio"
              name="analysis-mode"
              checked={mode === "comparison"}
              onChange={() => {
                setMode("comparison");
                if (!selected.length && municipality)
                  setSelected([municipality]);
              }}
              className="size-4 accent-[#0b5fd6]"
            />
            Comparação entre municípios
          </label>
          {mode === "comparison" && (
            <span className="text-sm text-muted-foreground">
              Escolha de 2 a 4 municípios
            </span>
          )}
        </fieldset>
      )}
      <div className="grid items-end gap-3 lg:grid-cols-[minmax(180px,1.7fr)_minmax(100px,1fr)_minmax(100px,1fr)] xl:grid-cols-[minmax(220px,1.7fr)_minmax(100px,1fr)_minmax(100px,1fr)_auto]">
        <MunicipalitySelect
          searchDisabled={loading}
          key={searchReset}
          municipalities={municipalities}
          value={mode === "individual" ? municipality : ""}
          disabled={loading || (mode === "comparison" && selected.length >= 4)}
          label={
            mode === "individual"
              ? "Município"
              : "Adicionar município à comparação"
          }
          placeholder={
            mode === "individual"
              ? "Todos os municípios (visão consolidada)"
              : selected.length >= 4
                ? "Limite de 4 municípios"
                : "Adicionar município"
          }
          excluded={mode === "comparison" ? selected : []}
          onChange={(value) => {
            if (mode === "individual") setMunicipality(value);
            else if (value && selected.length < 4 && !selected.includes(value))
              setSelected([...selected, value]);
          }}
        />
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
          <button type="submit" className="ds-btn ds-btn-primary">
            Aplicar filtros
          </button>
          <button
            type="button"
            className="ds-btn ds-btn-outline"
            onClick={() => {
              setSearchReset((value) => value + 1);
              setMunicipality("");
              setStart("");
              setEnd("");
              setSelected([]);
              setMode("individual");
              setValidation("");
              onApply({ municipality: "" }, initialSelection);
            }}
          >
            Limpar
          </button>
        </div>
      </div>
      {mode === "comparison" && (
        <div
          className="mt-3 flex flex-wrap gap-2"
          aria-label="Municípios selecionados"
        >
          {selected.length === 0 && (
            <p className="text-sm text-muted-foreground">
              Adicione pelo menos dois municípios para comparar.
            </p>
          )}
          {selected.map((code) => (
            <span
              key={code}
              className="ds-tag ds-tag-blue pr-1"
            >
              {names.get(code) ?? code}
              <button
                type="button"
                aria-label={"Remover " + (names.get(code) ?? code)}
                className="flex size-6 items-center justify-center rounded-full hover:bg-white"
                onClick={() => setSelected(selected.filter((c) => c !== code))}
              >
                <X size={14} />
              </button>
            </span>
          ))}
        </div>
      )}
      <p className="mt-3 text-sm text-muted-foreground">
        {!allowComparison ? "Nesta tela a consulta é de um município por vez. " : ""}
        Deixe os dois anos vazios para ver todo o período disponível.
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
