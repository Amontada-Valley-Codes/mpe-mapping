"use client";
import { useState } from "react";
import { Search, RotateCcw } from "lucide-react";
import { Button } from "@/shared/ui/button";
import { publicFiltersSchema, type PublicFilters } from "../public-contracts";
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
  return (
    <form
      aria-label="Recorte da análise"
      className="panel p-5"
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
      <div className="grid items-end gap-4 md:grid-cols-[minmax(180px,1.5fr)_minmax(110px,1fr)_auto]">
        <label className="field">
          Município
          <select
            value={municipality}
            disabled={loading}
            onChange={(e) => setMunicipality(e.target.value)}
          >
            <option value="">Todos os municípios</option>
            {municipalities.map((m) => (
              <option key={m.codigo_municipio} value={m.codigo_municipio}>
                {m.nome_municipio}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Ano
          <select
            value={year}
            onChange={(e) => {
              setValidation("");
              setYear(e.target.value);
            }}
          >
            {Array.from(
              { length: new Date().getFullYear() - 1990 + 1 },
              (_, i) => new Date().getFullYear() - i,
            ).map((year) => (
              <option key={year} value={year}>
                {year}
              </option>
            ))}
          </select>
        </label>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" className="h-10">
            <Search size={15} />
            Aplicar filtros
          </Button>
          <Button
            type="button"
            variant="outline"
            className="h-10"
            onClick={() => {
              setMunicipality("");
              setYear("2025");
              setValidation("");
              onApply({ municipality: "", startYear: 2025, endYear: 2025 });
            }}
          >
            <RotateCcw size={15} />
            Limpar
          </Button>
        </div>
      </div>
      {validation && (
        <p role="alert" className="field-error mt-3">
          {validation}
        </p>
      )}
      {error && (
        <div role="alert" className="mt-3 text-xs text-red-700">
          {error}{" "}
          <button type="button" onClick={onRetry} className="underline">
            Tentar carregar municípios novamente
          </button>
        </div>
      )}
    </form>
  );
}
