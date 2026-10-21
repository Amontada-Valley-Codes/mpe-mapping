"use client";
import { MunicipalitySelect } from "./MunicipalitySelect";
import { useState } from "react";
import { publicFiltersSchema, type PublicFilters } from "../public-contracts";

const CURRENT_YEAR = new Date().getFullYear();
const YEARS = Array.from(
  { length: CURRENT_YEAR - 1990 + 1 },
  (_, i) => CURRENT_YEAR - i,
);

export function PublicFiltersForm({
  municipalities,
  loading,
  error,
  onRetry,
  onApply,
}: {
  municipalities: { codigo_municipio: string; nome_municipio: string }[];
  loading: boolean;
  error?: string;
  onRetry: () => void;
  onApply: (filters: PublicFilters) => void;
}) {
  const [municipality, setMunicipality] = useState("");
  const [year, setYear] = useState("2025");
  const [validation, setValidation] = useState("");
  const [searchReset, setSearchReset] = useState(0);
  return (
    <form
      aria-label="Recorte da análise"
      className="no-print"
      onSubmit={(e) => {
        e.preventDefault();
        const parsed = publicFiltersSchema.safeParse({
          municipality,
          startYear: Number(year),
          endYear: Number(year),
        });
        if (!parsed.success) {
          setValidation("Selecione um ano válido.");
          return;
        }
        setValidation("");
        onApply(parsed.data);
      }}
    >
      <div className="grid items-end gap-3 sm:grid-cols-[minmax(200px,1.6fr)_minmax(110px,0.6fr)_auto]">
        <MunicipalitySelect
          key={searchReset}
          municipalities={municipalities}
          value={municipality}
          onChange={setMunicipality}
          disabled={loading}
        />
        <label className="field">
          Ano
          <select
            value={year}
            onChange={(e) => {
              setValidation("");
              setYear(e.target.value);
            }}
          >
            {YEARS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </label>
        <div className="flex flex-wrap gap-2">
          <button type="submit" className="ds-btn ds-btn-primary">
            Aplicar filtros
          </button>
          <button
            type="button"
            className="ds-btn ds-btn-outline"
            onClick={() => {
              setSearchReset((value) => value + 1);
              setMunicipality("");
              setYear("2025");
              setValidation("");
              onApply({ municipality: "", startYear: 2025, endYear: 2025 });
            }}
          >
            Limpar
          </button>
        </div>
      </div>
      {validation && (
        <p role="alert" className="field-error mt-3">
          {validation}
        </p>
      )}
      {error && (
        <div role="alert" className="field-error mt-3">
          {error}{" "}
          <button type="button" onClick={onRetry} className="underline">
            Tentar carregar municípios novamente
          </button>
        </div>
      )}
    </form>
  );
}
